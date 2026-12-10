# ServiceNow Integration & Flow Designer Guide

## 1. Architecture Overview

CampusAssist keeps all ServiceNow credentials strictly on the Express backend (`server/servicenow/adapter.ts` and `server/servicenow/mapper.ts`). The React frontend never receives instance credentials or tokens.

- **Local Demo Mode (default)**: When `SERVICENOW_INSTANCE_URL` and auth credentials are not configured in backend environment variables, the platform operates transparently in **Local Demo Mode**, generates deterministic Table API preview payloads, and persists records locally in `data/campus-triage-db.json`.
- **Connected to ServiceNow**: When backend environment variables are configured, creating or updating a request automatically invokes `POST` or `PATCH` against `/api/now/table/<SERVICENOW_TABLE_NAME>` and stores the returned `sys_id` and `number` in `request.externalRef` and `request.serviceNow`.

## 2. Environment Variables (Backend Only)

| Variable | Description | Default |
|---|---|---|
| `SERVICENOW_INSTANCE_URL` | Your ServiceNow instance base URL (placeholder, e.g. `https://<instance>.service-now.com`) | *(unset)* |
| `SERVICENOW_TABLE_NAME` | Target table (`u_student_request`, `incident`, or `sn_customerservice_case`) | `u_student_request` |
| `SERVICENOW_USERNAME` | ServiceNow integration user (for Basic auth) | *(unset)* |
| `SERVICENOW_PASSWORD` | ServiceNow integration password | *(unset)* |
| `SERVICENOW_OAUTH_TOKEN` | Optional OAuth Bearer token (takes precedence over Basic auth) | *(unset)* |

## 3. Data & Field Mapping

| CampusAssist Field | ServiceNow Field | Notes |
|---|---|---|
| `id` (`STU-YYYY-XXXX`) | `correlation_id` | Preserves local reference ID |
| `studentEmail / studentName` | `caller_id` | Matched against `sys_user` |
| `triage.category` | `category` | Classification label |
| `assignedGroup` | `assignment_group` | Mapped to `sys_user_group` |
| `triage.priority` | `priority` | `Urgent→1`, `High→2`, `Medium→3`, `Low→4` |
| `status` | `state` | `New→1`, `Assigned/In Progress/Escalated→2`, `Resolved→6`, `Closed→7` |
| `triage.summary` | `short_description` | Concise AI classification summary |
| `message` | `description` | Original student natural-language text |
| `resolutionNotes` | `close_notes` | Staff resolution summary |
| `escalationLevel` | `escalation` | Incremented on SLA breach or urgent override |

## 4. Backend Integration Endpoints

- `GET /api/servicenow/status` — Returns mode (`local-demo` | `connected`), table name, field mappings, and Flow Designer blueprints.
- `GET /api/servicenow/preview/:id` — Returns the exact Table API JSON payload mapped for a given request.
- `POST /api/servicenow/sync/:id` — Triggers backend Table API `POST`/`PATCH` sync (Admin only).

## 5. Flow Designer Blueprints

1. **CampusAssist AI Auto-Assignment Flow**: Triggered on insert of `u_student_request`; verifies confidence threshold, assigns `sys_user_group`, notifies student & staff.
2. **Priority SLA Breach & Supervisor Escalation**: Triggered at 100% Task SLA elapsed; increments `escalation`, logs Work Note, alerts Assignment Group Manager & Dean of Student Services.
3. **Urgent Safety & Wellbeing Human Handoff**: Triggered when priority is `1 - Critical` or safety flag is set; routes immediately to Security Desk or Wellness Desk on-call human responder.
