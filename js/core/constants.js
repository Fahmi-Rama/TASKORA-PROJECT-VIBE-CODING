export const CATEGORIES = [
  { value: "Uncategorized", label: "Uncategorized" },
  { value: "School", label: "School" },
  { value: "Coding", label: "Coding" },
  { value: "Projects", label: "Projects" },
  { value: "Personal", label: "Personal" },
];

export const ASSIGNABLE_CATEGORIES = ["School", "Coding", "Projects", "Personal"];

export const PRIORITIES = [
  { value: "Low", label: "Low" },
  { value: "Medium", label: "Medium" },
  { value: "High", label: "High" },
  { value: "Urgent", label: "Urgent" },
];

export const STATUSES = [
  { value: "Inbox", label: "Inbox" },
  { value: "To Do", label: "To Do" },
  { value: "In Progress", label: "In Progress" },
  { value: "Submitted", label: "Submitted" },
  { value: "Completed", label: "Completed" },
];

export const DEFAULT_CATEGORY = "Uncategorized";
export const DEFAULT_PRIORITY = "Medium";
export const DEFAULT_STATUS = "Inbox";
export const DEFAULT_TIMEZONE = "Asia/Jakarta";
export const MAX_TITLE_LENGTH = 140;
export const MAX_TEXT_LENGTH = 2000;