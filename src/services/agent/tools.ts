import { buildings as defaultBuildings } from '../../data/campus';
import { departments, getDepartment } from '../../data/departments';
import { searchKnowledgeBase } from '../../data/knowledge';
import { requestActions, requestRepository } from '../requests/repository';
import { computeRoutes, getIndoorPlan } from '../navigation/route';
import { searchCampus } from '../navigation/search';
import type { Building } from '../../types/campus';
import type { SupportRequest, TriageResult } from '../../types';

export const campusTools = {
  searchDepartments(query: string) {
    const q = query.trim().toLowerCase();
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q) ||
        d.assignmentGroup.toLowerCase().includes(q) ||
        d.services.some((s) => s.toLowerCase().includes(q)),
    );
  },

  searchBuildings(query: string, buildingList: Building[] = defaultBuildings) {
    const q = query.trim().toLowerCase();
    const hits = searchCampus(q).filter((h) => h.type === 'building');
    const matchedIds = new Set(hits.map((h) => h.id));
    return buildingList.filter(
      (b) =>
        matchedIds.has(b.id) ||
        b.name.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.services.some((s) => s.toLowerCase().includes(q)),
    );
  },

  getBuildingDetails(buildingId: string, buildingList: Building[] = defaultBuildings) {
    const building = buildingList.find((b) => b.id === buildingId);
    if (!building) return null;
    const hostedDepartments = departments.filter((d) => d.buildingId === building.id);
    return { building, departments: hostedDepartments };
  },

  findDepartmentLocation(departmentId: string, buildingList: Building[] = defaultBuildings) {
    const dept = getDepartment(departmentId);
    if (!dept) return null;
    const building = buildingList.find((b) => b.id === dept.buildingId);
    const indoor = getIndoorPlan(dept.id);
    return { department: dept, building, indoor };
  },

  calculateCampusRoute(fromBuildingId: string, toBuildingId: string, stepFreeOnly = false) {
    return computeRoutes(fromBuildingId, toBuildingId, { stepFreeOnly });
  },

  async createStudentRequest(input: { studentName: string; message: string; triage: TriageResult }): Promise<SupportRequest> {
    if (!input.message.trim()) throw new Error('Request description is required.');
    return requestRepository.create(input);
  },

  async getStudentRequests(): Promise<SupportRequest[]> {
    return requestRepository.list();
  },

  async getRequestStatus(requestId: string): Promise<SupportRequest | undefined> {
    return requestRepository.get(requestId);
  },

  async addRequestComment(requestId: string, text: string): Promise<SupportRequest> {
    if (!text.trim()) throw new Error('Comment cannot be empty.');
    return requestActions.sendUpdate(requestId, text.trim());
  },

  async escalateRequest(requestId: string, reason?: string): Promise<SupportRequest> {
    return requestActions.escalate(requestId, reason);
  },

  queryUniversityKnowledge(query: string) {
    return searchKnowledgeBase(query);
  },
};
