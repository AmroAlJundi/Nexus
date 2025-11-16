import { Agent } from "./types";

export const AGENTS: Agent[] = [
  {
    id: "it_agent",
    name: "IT Services Agent",
    description: "Handles IT requests, account creation, hardware provisioning, and technical support",
    capabilities: [
      { name: "create_ad_account", type: "action", description: "Create Active Directory account for new user" },
      { name: "provision_laptop", type: "action", description: "Set up and provision laptop with necessary software and configurations" },
      { name: "provision_phone", type: "action", description: "Provision university mobile device with email and apps" },
      { name: "grant_system_access", type: "action", description: "Grant access to university systems and resources" },
      { name: "create_it_ticket", type: "record", description: "Log IT support request in ServiceNow or ticketing system" },
      { name: "reset_password", type: "action", description: "Reset user password for university systems" },
      { name: "install_software", type: "action", description: "Install required software on user's machine" },
      { name: "setup_email", type: "action", description: "Configure email account and client settings" },
      { name: "configure_vpn_access", type: "action", description: "Set up VPN access for remote connectivity" },
      { name: "book_video_conference_equipment", type: "action", description: "Reserve video conference room and AV equipment" }
    ],
    accomplishedTasks: [
      "Created 47 AD accounts this month",
      "Provisioned 23 laptops for new hires",
      "Resolved 156 support tickets",
      "Set up 12 conference rooms with AV equipment"
    ]
  },
  {
    id: "facilities_agent",
    name: "Facilities Management Agent",
    description: "Manages building maintenance, room assignments, and physical resources",
    capabilities: [
      { name: "assign_office_space", type: "action", description: "Assign office or workspace to faculty or staff" },
      { name: "create_maintenance_ticket", type: "record", description: "Log maintenance request in facilities management system" },
      { name: "book_meeting_room", type: "action", description: "Reserve conference or meeting room for event" },
      { name: "request_furniture", type: "action", description: "Order and arrange delivery of office furniture" },
      { name: "schedule_building_access", type: "action", description: "Set up after-hours or special building access" },
      { name: "order_keys_badges", type: "action", description: "Issue building keys and access badges" },
      { name: "handle_hvac_issues", type: "action", description: "Dispatch technician for heating/cooling issues" },
      { name: "manage_parking_permits", type: "action", description: "Process parking permit requests and assignments" },
      { name: "schedule_room_setup", type: "action", description: "Arrange room setup for events or meetings" },
      { name: "coordinate_moves", type: "action", description: "Coordinate office moves and space changes" }
    ],
    accomplishedTasks: [
      "Assigned 15 offices to new faculty",
      "Completed 89 maintenance requests",
      "Managed 234 room bookings",
      "Issued 67 building access badges"
    ]
  },
  {
    id: "hr_agent",
    name: "HR Agent",
    description: "Handles employee onboarding, payroll, benefits, and personnel records",
    capabilities: [
      { name: "create_employee_record", type: "record", description: "Create new employee record in HR system (Workday, Banner)" },
      { name: "setup_payroll", type: "action", description: "Configure payroll information and payment schedule" },
      { name: "enroll_benefits", type: "action", description: "Enroll employee in health insurance, retirement, and other benefits" },
      { name: "submit_i9_verification", type: "record", description: "Submit I-9 employment eligibility verification form" },
      { name: "schedule_orientation", type: "action", description: "Schedule new employee orientation session" },
      { name: "process_background_check", type: "action", description: "Initiate and process background check for new hire" },
      { name: "setup_retirement_account", type: "action", description: "Set up retirement account (403b, pension)" },
      { name: "create_personnel_file", type: "record", description: "Create and maintain personnel file with employment documents" },
      { name: "assign_employee_id", type: "action", description: "Generate and assign unique employee identification number" },
      { name: "setup_direct_deposit", type: "action", description: "Configure direct deposit for payroll" }
    ],
    accomplishedTasks: [
      "Onboarded 31 new employees this semester",
      "Processed 45 benefits enrollments",
      "Completed 28 background checks",
      "Scheduled 12 orientation sessions"
    ]
  },
  {
    id: "registrar_agent",
    name: "Registrar Agent",
    description: "Manages course scheduling, classroom assignments, and academic records",
    capabilities: [
      { name: "assign_classroom", type: "action", description: "Assign classroom space for course section" },
      { name: "register_course_in_sis", type: "record", description: "Register course in Student Information System (Banner, PeopleSoft)" },
      { name: "create_course_section", type: "action", description: "Create new course section with CRN and schedule" },
      { name: "grant_canvas_access", type: "action", description: "Grant instructor access to Canvas LMS course shell" },
      { name: "setup_course_roster", type: "record", description: "Set up and maintain course enrollment roster" },
      { name: "schedule_exam_room", type: "action", description: "Reserve and schedule exam room for final exams" },
      { name: "process_grade_submission", type: "record", description: "Process and record final grade submissions" },
      { name: "handle_enrollment_caps", type: "action", description: "Manage course enrollment capacity and exceptions" },
      { name: "manage_waitlists", type: "action", description: "Administer course waitlists and seat releases" },
      { name: "coordinate_class_times", type: "action", description: "Coordinate and resolve class time conflicts" }
    ],
    accomplishedTasks: [
      "Scheduled 412 courses for Spring semester",
      "Assigned 89 classrooms",
      "Processed 1,234 enrollment requests",
      "Coordinated 45 exam room bookings"
    ]
  }
];

export function getAgentById(id: string): Agent | undefined {
  return AGENTS.find(agent => agent.id === id);
}

export function getRelevantAgents(request: string): Agent[] {
  // Simple keyword matching for MVP
  // In production, this would use embeddings or more sophisticated matching
  const requestLower = request.toLowerCase();

  return AGENTS.filter(agent => {
    // Common keywords for each agent type
    const itKeywords = ["account", "laptop", "computer", "password", "email", "software", "it", "technical"];
    const facilityKeywords = ["office", "room", "space", "building", "maintenance", "furniture", "hvac", "key", "badge", "meeting", "conference"];
    const hrKeywords = ["hire", "onboard", "payroll", "benefits", "employee", "personnel", "orientation"];
    const registrarKeywords = ["course", "class", "classroom", "schedule", "canvas", "exam", "enrollment", "book", "reserve"];

    if (agent.id === "it_agent") {
      return itKeywords.some(kw => requestLower.includes(kw));
    }
    if (agent.id === "facilities_agent") {
      return facilityKeywords.some(kw => requestLower.includes(kw));
    }
    if (agent.id === "hr_agent") {
      return hrKeywords.some(kw => requestLower.includes(kw));
    }
    if (agent.id === "registrar_agent") {
      return registrarKeywords.some(kw => requestLower.includes(kw));
    }

    return false;
  });
}
