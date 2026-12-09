import { driver } from "driver.js";
import "driver.js/dist/driver.css";

/**
 * Interactive CRM guided tour (Driver.js).
 * Highlights the real sidebar navigation items via stable [data-tour] anchors.
 * A single instance is enforced; missing/off-screen targets are skipped.
 */

let activeTour = null;

const TOUR_STEPS = [
  {
    href: "/dashboard",
    description:
      "Welcome to your CRM Dashboard. This is your central workspace where you can monitor important business activities and get an overview of your CRM.",
  },
  {
    href: "/leads",
    description:
      "This is your Leads section. Here you can manage potential customers, track their status, and monitor your sales opportunities.",
  },
  {
    href: "/follow-ups",
    description:
      "Use Follow-ups to monitor upcoming touchpoints and sales activities so you never miss a follow-up.",
  },
  {
    href: "/clients",
    description:
      "Manage your customer and business contact information here. This section helps you maintain organized customer records.",
  },
  {
    href: "/lost-leads",
    description:
      "Review closed-lost deals here to understand why opportunities were lost. History is preserved for reporting.",
  },
  {
    href: "/finance",
    description:
      "Use this section to review your financial information, payments, expenses, revenue, and profit where available.",
  },
  {
    href: "/analytics",
    description:
      "Access your business reports and review important performance information across services and sources.",
  },
  {
    href: "/settings",
    description:
      "Manage your CRM preferences and available configuration options here.",
  },
  {
    href: "/assistant",
    description:
      "This is your CRM Assistant. Use it to view live CRM insights, get a quick overview of leads, revenue and projects, or replay this guided tour. You can drag it anywhere on screen.",
  },
  {
    href: "/reminders",
    description:
      "Set Reminders here. Create reminders with a title, note and a date/time — due reminders appear on the notification bell for 48 hours.",
  },
  {
    href: "/bills",
    description:
      "The Bill Maker lets you create professional bills with any number of services, tax, extra charges and UPI or bank payment details. Download or share each bill as PDF or Word.",
  },
];

function isVisible(element) {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function isTourActive() {
  return Boolean(activeTour);
}

export function startCrmTour() {
  if (activeTour) return false;

  const steps = TOUR_STEPS.map((step) => {
    const element = document.querySelector(`[data-tour="${step.href}"]`);
    return { element, description: step.description };
  })
    .filter((step) => isVisible(step.element))
    .map((step) => ({
      element: step.element,
      popover: {
        title: step.element?.getAttribute("data-tour-label") || "CRM Tour",
        description: step.description,
      },
    }));

  if (steps.length === 0) return false;

  activeTour = driver({
    showProgress: true,
    showButtons: ["next", "previous", "close"],
    nextBtnText: "Next",
    prevBtnText: "Previous",
    doneBtnText: "Done",
    closeBtnText: "Skip",
    progressText: "{{current}} of {{total}}",
    smoothScroll: true,
    steps,
    onDestroyed: () => {
      activeTour = null;
    },
  });

  activeTour.drive();
  return true;
}

export function destroyCrmTour() {
  if (activeTour) {
    activeTour.destroy();
    activeTour = null;
  }
}