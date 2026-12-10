import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { IconArrowRight, IconHome, IconMinus, IconPin, IconPlus, IconSparkles } from '../../components/Icons';
import { useCampus } from '../../contexts/CampusContext';
import type { Building } from '../../types/campus';

interface Props {
  destBuilding?: Building;
  onEnterCampus: () => void;
}

interface GlobeAnchor {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  isCampus?: boolean;
}

function latLngToVec3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function buildEarthTexture(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean gradient
  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#091B36');
  ocean.addColorStop(0.5, '#0B2547');
  ocean.addColorStop(1, '#07172F');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle lat/lng grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Stylized continental silhouettes (mapped in equirectangular projection)
  const drawLand = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  ctx.fillStyle = '#183C5A';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.4;

  // North America
  drawLand([[-165, 65], [-130, 70], [-85, 65], [-60, 48], [-78, 25], [-98, 18], [-115, 28], [-126, 48], [-152, 60]]);
  // South America
  drawLand([[-80, 10], [-52, 5], [-36, -8], [-44, -24], [-62, -40], [-70, -54], [-76, -38], [-81, -4]]);
  // Europe
  drawLand([[-10, 36], [5, 43], [28, 42], [40, 56], [28, 68], [5, 62], [-8, 52]]);
  // Africa
  drawLand([[-16, 16], [10, 34], [34, 30], [50, 12], [40, -14], [24, -34], [14, -22], [8, 4], [-12, 6]]);
  // Asia
  drawLand([[36, 42], [65, 66], [120, 70], [168, 65], [142, 42], [122, 24], [104, 10], [80, 8], [68, 24], [48, 30]]);
  // Australia
  drawLand([[114, -22], [134, -12], [152, -26], [146, -38], [126, -34], [114, -32]]);

  // Soft city light clusters
  ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
  const hubs: [number, number][] = [
    [-74, 40.7], [-122, 37.7], [-0.1, 51.5], [2.3, 48.8], [77.2, 28.6], [80.6, 16.5],
    [139.7, 35.6], [103.8, 1.3], [151.2, -33.8], [-46.6, -23.5], [31.2, 30.0],
  ];
  for (const [lon, lat] of hubs) {
    const x = ((lon + 180) / 360) * 1024;
    const y = ((90 - lat) / 180) * 512;
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export default function GlobeView({ destBuilding, onEnterCampus }: Props) {
  const campus = useCampus();
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);
  const [zoomFactor, setZoomFactor] = useState(1);
  const [flying, setFlying] = useState(false);

  // Use configured coordinates if supplied; otherwise place prototype visual beacon on a clearly labelled sample reference
  const campusLat = campus.coordinatesConfigured && campus.lat !== null ? campus.lat : 17.385;
  const campusLng = campus.coordinatesConfigured && campus.lng !== null ? campus.lng : 78.4867;

  const anchors: GlobeAnchor[] = [
    {
      id: 'university',
      label: campus.campusLabel,
      subtitle: campus.coordinatesConfigured
        ? `${campusLat.toFixed(4)}°, ${campusLng.toFixed(4)}° (Configured)`
        : 'Prototype Preview Beacon (Set CAMPUS_LAT & CAMPUS_LNG for real coords)',
      lat: campusLat,
      lng: campusLng,
      isCampus: true,
    },
    { id: 'na', label: 'North America Hub', subtitle: 'Sample Academic Partner Node', lat: 37.4, lng: -122.1 },
    { id: 'eu', label: 'Europe Hub', subtitle: 'Sample Research Exchange Node', lat: 48.8, lng: 2.3 },
    { id: 'ap', label: 'Asia-Pacific Hub', subtitle: 'Sample Innovation Corridor', lat: 1.35, lng: 103.8 },
  ];

  const [selectedAnchor, setSelectedAnchor] = useState<GlobeAnchor>(anchors[0]);
  const controlsRef = useRef<{
    focusLatLng: (lat: number, lng: number, zoom?: number) => void;
    zoomBy: (delta: number) => void;
    reset: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 520;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.z = 3.1;

    // Deep space stars
    const starPositions = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const r = 14 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPositions[i * 3 + 2] = r * Math.cos(phi);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.045, transparent: true, opacity: 0.75 }));
    scene.add(stars);

    // Lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 1.45);
    sun.position.set(4, 2.2, 4);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rim.position.set(-4, -1.5, -3);
    scene.add(rim);

    // Globe Group
    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const earthTex = new THREE.CanvasTexture(buildEarthTexture());
    earthTex.colorSpace = THREE.SRGBColorSpace;
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 56, 56),
      new THREE.MeshPhongMaterial({ map: earthTex, specular: new THREE.Color(0x1d4ed8), shininess: 22 }),
    );
    globeGroup.add(earth);

    // Subtle atmospheric shell
    const atmos = new THREE.Mesh(
      new THREE.SphereGeometry(1.06, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.12, side: THREE.BackSide }),
    );
    globeGroup.add(atmos);

    // Subtle cloud wireframe/rings
    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.004, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.4 }),
    );
    orbitRing.rotation.x = Math.PI * 0.38;
    orbitRing.rotation.y = Math.PI * 0.12;
    globeGroup.add(orbitRing);

    // Markers
    const markerMeshes: Array<{ mesh: THREE.Mesh; anchor: GlobeAnchor }> = [];
    for (const a of anchors) {
      const pos = latLngToVec3(a.lat, a.lng, 1.025);
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(a.isCampus ? 0.036 : 0.022, 20, 20),
        new THREE.MeshBasicMaterial({ color: a.isCampus ? 0xfacc15 : 0x38bdf8 }),
      );
      marker.position.copy(pos);
      globeGroup.add(marker);
      markerMeshes.push({ mesh: marker, anchor: a });

      if (a.isCampus) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.05, 0.072, 32),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
        );
        ring.position.copy(latLngToVec3(a.lat, a.lng, 1.028));
        ring.lookAt(ring.position.clone().multiplyScalar(2));
        globeGroup.add(ring);
      }
    }

    // Initial orientation pointing toward campus anchor
    const targetRot = {
      y: -(campusLng * Math.PI) / 180 - Math.PI / 2,
      x: (campusLat * Math.PI) / 180 * 0.65,
    };
    globeGroup.rotation.y = targetRot.y;
    globeGroup.rotation.x = targetRot.x;
    let targetZ = 3.05;
    let autoSpin = true;

    controlsRef.current = {
      focusLatLng: (lat: number, lng: number, zoom = 2.45) => {
        autoSpin = false;
        targetRot.y = -(lng * Math.PI) / 180 - Math.PI / 2;
        targetRot.x = Math.max(-1.1, Math.min(1.1, (lat * Math.PI) / 180 * 0.8));
        targetZ = zoom;
        setZoomFactor(Number((3.05 / zoom).toFixed(2)));
      },
      zoomBy: (delta: number) => {
        targetZ = Math.max(1.9, Math.min(4.4, targetZ + delta));
        setZoomFactor(Number((3.05 / targetZ).toFixed(2)));
      },
      reset: () => {
        autoSpin = true;
        targetZ = 3.05;
        targetRot.y = -(campusLng * Math.PI) / 180 - Math.PI / 2;
        targetRot.x = (campusLat * Math.PI) / 180 * 0.65;
        setZoomFactor(1);
      },
    };

    // Pointer interaction
    let dragging = false;
    let prev = { x: 0, y: 0 };
    let downPos = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      autoSpin = false;
      prev = { x: e.clientX, y: e.clientY };
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      targetRot.y += dx * 0.0065;
      targetRot.x = Math.max(-1.2, Math.min(1.2, targetRot.x + dy * 0.0065));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      dragging = false;
      if (moved < 5) {
        const rect = renderer.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(markerMeshes.map((m) => m.mesh));
        if (hits.length > 0) {
          const hit = markerMeshes.find((m) => m.mesh === hits[0].object);
          if (hit) {
            setSelectedAnchor(hit.anchor);
            controlsRef.current?.focusLatLng(hit.anchor.lat, hit.anchor.lng, hit.anchor.isCampus ? 2.25 : 2.65);
          }
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      controlsRef.current?.zoomBy(e.deltaY * 0.0014);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (autoSpin) targetRot.y += 0.0014;
      globeGroup.rotation.y += (targetRot.y - globeGroup.rotation.y) * 0.08;
      globeGroup.rotation.x += (targetRot.x - globeGroup.rotation.x) * 0.08;
      camera.position.z += (targetZ - camera.position.z) * 0.09;
      stars.rotation.y += 0.0002;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [campusLat, campusLng]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleZoomToCampus = () => {
    setFlying(true);
    setSelectedAnchor(anchors[0]);
    controlsRef.current?.focusLatLng(campusLat, campusLng, 1.95);
    window.setTimeout(() => {
      setFlying(false);
      onEnterCampus();
    }, 650);
  };

  return (
    <div className="globe-stage" data-testid="globe-view">
      {!webglError ? (
        <div ref={mountRef} className="globe-canvas" role="application" aria-label="Interactive 3D Earth Digital Twin" />
      ) : (
        <div className="globe-fallback">
          <div className="globe-badge-ring">
            <span>AI CAMPUS · DIGITAL TWIN</span>
            <small>WebGL preview unavailable in headless context; interactive controls remain active.</small>
          </div>
        </div>
      )}

      {/* Top-left AI Campus Grounded Badge */}
      <div className="globe-hud-top">
        <div className="campus-badge-pill">
          <span className="gold-dot" />
          <span>AI CAMPUS · {campus.coordinatesConfigured ? 'GEO CONFIGURED' : 'PROTOTYPE ANCHOR'}</span>
        </div>
        {destBuilding && (
          <div className="campus-badge-pill dest">
            <IconPin /> Destination: <b>{destBuilding.name}</b>
          </div>
        )}
      </div>

      {/* Left floating location selector */}
      <div className="globe-hud-card">
        <span className="eyebrow"><IconSparkles /> 3D Digital Twin</span>
        <h3>{selectedAnchor.label}</h3>
        <p>{selectedAnchor.subtitle}</p>
        <div className="globe-anchors">
          {anchors.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`chip btn${selectedAnchor.id === a.id ? ' on' : ''}`}
              onClick={() => {
                setSelectedAnchor(a);
                controlsRef.current?.focusLatLng(a.lat, a.lng, a.isCampus ? 2.25 : 2.65);
              }}
            >
              {a.isCampus ? '★ University' : a.label}
            </button>
          ))}
        </div>
        <div className="actions" style={{ marginTop: 10 }}>
          <button type="button" className="primary sm" onClick={handleZoomToCampus} disabled={flying}>
            {flying ? 'Zooming to Campus…' : 'Enter Satellite Campus'} <IconArrowRight />
          </button>
        </div>
      </div>

      {/* Bottom-right controls */}
      <div className="map-controls" role="group" aria-label="Globe controls">
        <button type="button" onClick={() => controlsRef.current?.zoomBy(-0.35)} aria-label="Zoom in globe"><IconPlus /></button>
        <button type="button" onClick={() => controlsRef.current?.zoomBy(0.35)} aria-label="Zoom out globe"><IconMinus /></button>
        <button type="button" onClick={() => controlsRef.current?.reset()} aria-label="Reset globe"><IconHome /></button>
      </div>

      <div className="globe-zoom-readout">Drag to orbit · Scroll to zoom ({zoomFactor}×)</div>
    </div>
  );
}
