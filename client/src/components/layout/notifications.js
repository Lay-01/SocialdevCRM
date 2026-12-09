import { listFollowUps, listProjects } from "@/services";
import { listReminders, isReminderNotifying } from "@/services/reminders";

/**
 * Aggregates everything the notification bell should surface:
 * - Reminders inside their 48h notify window
 * - Follow-ups (overdue / due today / upcoming)
 * - Project deadlines within the next 7 days (or overdue)
 */
export async function loadNotifications() {
  const [followUps, projects, reminders] = await Promise.all([
    listFollowUps(),
    listProjects(),
    listReminders(),
  ]);

  const items = [];

  for (const reminder of reminders) {
    if (isReminderNotifying(reminder)) {
      items.push({
        id: `rem-${reminder.id}`,
        kind: "reminder",
        title: reminder.title,
        note: reminder.note,
        at: reminder.at,
        reminderId: reminder.id,
      });
    }
  }

  for (const followUp of followUps?.all || []) {
    if (followUp.completed) continue;
    if (["overdue", "due_today", "upcoming"].includes(followUp.status)) {
      const related =
        followUp.lead?.businessName ||
        followUp.client?.businessName ||
        followUp.project?.projectName ||
        "Follow-up";
      items.push({
        id: `fu-${followUp.id}`,
        kind: "followup",
        title: related,
        note: followUp.notes,
        at: followUp.at,
        status: followUp.status,
      });
    }
  }

  const weekMs = 7 * 24 * 60 * 60 * 1000;
  for (const project of projects || []) {
    if (!project.deadline) continue;
    const diff = new Date(project.deadline).getTime() - Date.now();
    if (diff <= weekMs) {
      items.push({
        id: `pr-${project.id}`,
        kind: "project",
        title: project.projectName || "Project",
        note: `Deadline ${new Date(project.deadline).toLocaleDateString()}`,
        at: project.deadline,
        status: diff < 0 ? "overdue" : "upcoming",
      });
    }
  }

  items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  return items;
}