import type { Building, DecorItem, GraphEdge, GraphNode, IndoorRoute } from '../types/campus';

/** PROTOTYPE CAMPUS — a fictional layout for demonstration. Replace buildings, graph, scale and
 *  indoor routes with surveyed data (or a ServiceNow cmn_location / floor-plan feed) for production. */
export const CAMPUS_NAME = 'Sample University Campus';
export const CAMPUS_DATA_NOTICE = 'Prototype campus map — fictional layout, distances come from the configured sample walking graph.';
export const MAP_SIZE = { w: 1000, h: 700 };

/** Scale and walking assumptions used for every distance / time estimate. */
export const WALK_CONFIG = {
  metersPerUnit: 0.42,       // 1 map unit = 0.42 m (map ≈ 420 m wide)
  walkingSpeedMps: 1.3,      // average walking pace
  secondsPerFloorStairs: 18,
  secondsPerFloorLift: 25,
};

const f = (...labels: string[]) => labels.map((label, level) => ({ level, label }));

export const buildings: Building[] = [
  { id: 'admin-block', name: 'Administrative Block', shortName: 'Admin Block', category: 'administration', shape: { x: 290, y: 290, w: 170, h: 104 }, entranceNodeId: 'e-admin',
    description: 'Central administration — student financial services, scholarships and placements.', floors: f('Ground Floor', 'First Floor', 'Second Floor'),
    services: ['Lifts and staircases', 'Notice boards', 'Restrooms on every floor'], openHours: 'Mon–Fri, 09:30–17:00', accessibility: ['Ramp at main entrance', 'Lift to all floors'],
    satellitePos: { xPct: 33, yPct: 68 } },
  { id: 'academic-block', name: 'Academic Block', shortName: 'Academic Block', category: 'academic', shape: { x: 541, y: 290, w: 170, h: 104 }, entranceNodeId: 'e-academic',
    description: 'Lecture halls, faculty offices, the Examination Cell and Academic Affairs.', floors: f('Ground Floor', 'First Floor', 'Second Floor'),
    services: ['Lecture halls', 'Faculty offices', 'Lifts and staircases'], openHours: 'Mon–Sat, 08:30–18:00', accessibility: ['Ramp at main entrance', 'Lift to all floors'],
    satellitePos: { xPct: 54, yPct: 44 } },
  { id: 'library-it', name: 'Library & IT Centre', shortName: 'Library & IT', category: 'services', shape: { x: 290, y: 478, w: 170, h: 92 }, entranceNodeId: 'e-library',
    description: 'Central library, reading rooms and the IT service desk.', floors: f('Ground Floor', 'First Floor'),
    services: ['Reading halls', 'Computer lab', 'Printing'], openHours: 'Mon–Sat, 08:30–19:00', accessibility: ['Step-free entrance'],
    satellitePos: { xPct: 22, yPct: 24 } },
  { id: 'student-centre', name: 'Student Centre', shortName: 'Student Centre', category: 'services', shape: { x: 541, y: 478, w: 170, h: 92 }, entranceNodeId: 'e-student',
    description: 'Student affairs help desk, counselling and wellness, and the campus health centre.', floors: f('Ground Floor', 'First Floor'),
    services: ['Help desk', 'Quiet rooms', 'Clinic'], openHours: 'Daily, 08:00–20:00', accessibility: ['Step-free entrance', 'Accessible restroom'],
    satellitePos: { xPct: 77, yPct: 62 } },
  { id: 'hostel-block', name: 'Hostel Block', shortName: 'Hostel Block', category: 'residential', shape: { x: 60, y: 290, w: 144, h: 170 }, entranceNodeId: 'e-hostel',
    description: 'Student residence with the warden office on the ground floor.', floors: f('Ground Floor', 'Floor 1', 'Floor 2', 'Floor 3'),
    services: ['Mess hall', 'Laundry', 'Common room'], openHours: 'Residents 24 × 7; office 09:00–18:00', accessibility: ['Ramp at entrance'],
    satellitePos: { xPct: 78, yPct: 16 } },
  { id: 'main-gate', name: 'Main Gate & Security', shortName: 'Main Gate', category: 'gate', shape: { x: 440, y: 656, w: 120, h: 30 }, entranceNodeId: 'e-gate',
    description: 'Campus entrance, visitor desk, transport counter and the 24-hour security control room.', floors: f('Ground Floor'),
    services: ['Visitor registration', 'Lost & found', 'Transport counter'], openHours: '24 × 7', accessibility: ['Step-free'],
    satellitePos: { xPct: 58, yPct: 82 } },
  { id: 'canteen', name: 'Food Court & Canteen', shortName: 'Canteen', category: 'recreation', shape: { x: 796, y: 330, w: 144, h: 92 }, entranceNodeId: 'e-canteen',
    description: 'Student food court and café seating.', floors: f('Ground Floor'),
    services: ['Food stalls', 'Seating area'], openHours: 'Daily, 08:00–21:00', accessibility: ['Step-free'],
    satellitePos: { xPct: 22, yPct: 48 } },
  { id: 'auditorium', name: 'Auditorium', shortName: 'Auditorium', category: 'recreation', shape: { x: 796, y: 474, w: 144, h: 108 }, entranceNodeId: 'e-auditorium',
    description: 'Main hall for events, seminars and convocation.', floors: f('Ground Floor'),
    services: ['Event seating', 'Stage and AV'], openHours: 'During events', accessibility: ['Step-free', 'Wheelchair seating'],
    satellitePos: { xPct: 50, yPct: 21 } },
  { id: 'sports-ground', name: 'Sports Ground', shortName: 'Sports Ground', category: 'recreation', shape: { x: 560, y: 60, w: 380, h: 150 }, entranceNodeId: 'e-sports',
    description: 'Outdoor track, field and courts.', floors: f('Ground'),
    services: ['Track and field', 'Courts'], openHours: 'Daily, 06:00–19:00', accessibility: ['Step-free access'],
    satellitePos: { xPct: 80, yPct: 39 } },
];

export const nodes: GraphNode[] = [
  // road junctions
  { id: 'n-a', x: 500, y: 590 }, { id: 'n-b', x: 500, y: 430 }, { id: 'n-c', x: 500, y: 262 },
  { id: 'n-w1', x: 252, y: 432 }, { id: 'n-w2', x: 248, y: 262 }, { id: 'n-w3', x: 236, y: 596 },
  { id: 'n-e1', x: 752, y: 428 }, { id: 'n-e2', x: 756, y: 262 }, { id: 'n-e3', x: 764, y: 598 },
  // mid-road access points
  { id: 'n-ra', x: 375, y: 431 }, { id: 'n-rac', x: 626, y: 430 }, { id: 'n-rh', x: 250, y: 372 },
  { id: 'n-rc', x: 754, y: 376 }, { id: 'n-rau', x: 758, y: 520 },
  // building entrances
  { id: 'e-admin', x: 375, y: 394 }, { id: 'e-academic', x: 626, y: 394 }, { id: 'e-library', x: 375, y: 478 },
  { id: 'e-student', x: 626, y: 478 }, { id: 'e-hostel', x: 204, y: 372 }, { id: 'e-gate', x: 500, y: 656 },
  { id: 'e-canteen', x: 796, y: 376 }, { id: 'e-auditorium', x: 796, y: 520 }, { id: 'e-sports', x: 756, y: 210 },
];

const e = (from: string, to: string, name: string, kind: 'road' | 'path' = 'road', stepFree = true): GraphEdge => ({ id: `${from}~${to}`, from, to, name, kind, stepFree });

export const edges: GraphEdge[] = [
  e('e-gate', 'n-a', 'Main Avenue'), e('n-a', 'n-b', 'Main Avenue'), e('n-b', 'n-c', 'Main Avenue'),
  e('n-b', 'n-ra', 'Central Walk'), e('n-ra', 'n-w1', 'Central Walk'),
  e('n-b', 'n-rac', 'Central Walk'), e('n-rac', 'n-e1', 'Central Walk'),
  e('n-w1', 'n-rh', 'West Road'), e('n-rh', 'n-w2', 'West Road'),
  e('n-w1', 'n-w3', 'Hostel Slope Steps', 'path', false),
  e('n-w3', 'n-a', 'South Ring Road'), e('n-a', 'n-e3', 'South Ring Road'),
  e('n-e3', 'n-rau', 'East Road'), e('n-rau', 'n-e1', 'East Road'),
  e('n-e1', 'n-rc', 'East Road'), e('n-rc', 'n-e2', 'East Road'),
  e('n-w2', 'n-c', 'North Ring Road'), e('n-c', 'n-e2', 'North Ring Road'),
  e('e-admin', 'n-ra', 'Admin Walk', 'path'), e('e-library', 'n-ra', 'Library Walk', 'path'),
  e('e-academic', 'n-rac', 'Academic Walk', 'path'), e('e-student', 'n-rac', 'Student Centre Walk', 'path'),
  e('e-hostel', 'n-rh', 'Hostel Walk', 'path'), e('e-canteen', 'n-rc', 'Canteen Walk', 'path'),
  e('e-auditorium', 'n-rau', 'Auditorium Walk', 'path'), e('e-sports', 'n-e2', 'Sports Walk', 'path'),
];

/** Indoor routing exists ONLY for the departments below. Everything else shows floor and room
 *  details but is explicitly marked as "indoor route not configured". */
export const indoorRoutes: Record<string, IndoorRoute> = {
  scholarship: { steps: [{ text: 'Enter the main lobby and walk to the staircase', meters: 12 }, { text: 'Go up to the First Floor', floors: 1, via: 'stairs' }, { text: 'Turn left and follow the corridor to Room 104', meters: 24 }] },
  finance: { steps: [{ text: 'Enter the main lobby and turn right', meters: 10 }, { text: 'Follow the ground-floor corridor to Room 002', meters: 22 }] },
  placement: { steps: [{ text: 'Enter the main lobby and take the lift', meters: 12 }, { text: 'Go up to the Second Floor', floors: 2, via: 'lift' }, { text: 'Walk straight along the corridor to Room 201', meters: 18 }] },
  exam: { steps: [{ text: 'Enter the lobby and take the lift', meters: 14 }, { text: 'Go up to the Second Floor', floors: 2, via: 'lift' }, { text: 'Turn right and walk to Room 210', meters: 30 }] },
  academics: { steps: [{ text: 'Enter the lobby and walk to the staircase', meters: 14 }, { text: 'Go up to the First Floor', floors: 1, via: 'stairs' }, { text: 'Follow the corridor to Room 112', meters: 20 }] },
};

export const decor: DecorItem[] = [
  { kind: 'pond', x: 150, y: 140, w: 120, h: 60, label: 'Lake' },
  { kind: 'lawn', x: 40, y: 40, w: 420, h: 190 },
  { kind: 'parking', x: 52, y: 490, w: 150, h: 90, label: 'Parking' },
  { kind: 'lawn', x: 790, y: 610, w: 170, h: 70, label: 'Garden' },
  { kind: 'plaza', x: 500, y: 430, r: 46, label: 'Central Plaza' },
  ...[[90, 90], [230, 70], [310, 190], [400, 100], [420, 200], [80, 200], [610, 640], [660, 620], [700, 650], [880, 640], [60, 620], [110, 650], [330, 640], [680, 250]].map(([x, y]) => ({ kind: 'tree' as const, x, y, r: 11 })),
];

export const getBuilding = (id: string) => buildings.find((b) => b.id === id);
