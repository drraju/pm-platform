import { hasAnyPermission } from "@/features/auth";
import type { CommandDefinition, CommandProvider } from "@/lib/commands";
import type { ApplicationCommandContext } from "../application-command-context";

type NavigationProviderOptions = {
  command: CommandDefinition;
  permissionKeys: readonly string[];
  providerId: string;
  requiredPermissions: readonly string[];
};

function navigationProvider({
  command,
  permissionKeys,
  providerId,
  requiredPermissions,
}: NavigationProviderOptions): CommandProvider {
  return {
    id: providerId,
    getCommands: () => [
      {
        ...command,
        enabled: hasAnyPermission([...permissionKeys], [...requiredPermissions]),
      },
    ],
  };
}

export function createDashboardCommandProvider(
  context: ApplicationCommandContext,
) {
  return navigationProvider({
    command: {
      category: "Navigation",
      icon: "home",
      id: "dashboard.open",
      keywords: ["home", "personal", "workspace", "today"],
      navigationTarget: "/today",
      subtitle: "Update the work that is open today",
      title: "Go to Today",
    },
    permissionKeys: context.permissionKeys,
    providerId: "dashboard",
    requiredPermissions: ["dashboard.view", "work.update", "task.update"],
  });
}

export function createPortfolioCommandProvider(
  context: ApplicationCommandContext,
) {
  return navigationProvider({
    command: {
      category: "Navigation",
      icon: "portfolio",
      id: "portfolio.open",
      keywords: ["program", "oversight", "summary", "leadership", "health", "executive"],
      navigationTarget: "/programs",
      subtitle: "Projects grouped for leadership",
      title: "Go to Programs",
    },
    permissionKeys: context.permissionKeys,
    providerId: "portfolio",
    requiredPermissions: ["program.view", "portfolio.view", "executive.view"],
  });
}

export function createProjectsCommandProvider(
  context: ApplicationCommandContext,
) {
  return navigationProvider({
    command: {
      category: "Projects",
      icon: "folder",
      id: "projects.open",
      keywords: ["delivery", "workspace", "list"],
      navigationTarget: "/projects",
      subtitle: "Browse and manage projects",
      title: "Open My Projects",
    },
    permissionKeys: context.permissionKeys,
    providerId: "projects",
    requiredPermissions: ["project.read"],
  });
}

export function createPlanningCommandProvider(
  context: ApplicationCommandContext,
) {
  return navigationProvider({
    command: {
      category: "Planning",
      icon: "timeline",
      id: "planning.open",
      keywords: ["schedule", "timeline", "wbs", "plan"],
      navigationTarget: context.projectId
        ? `/projects/${context.projectId}/plan`
        : "/projects",
      subtitle: context.projectId
        ? "Open the plan for the current project"
        : "Choose a project to open its plan",
      title: "Go to Plan",
    },
    permissionKeys: context.permissionKeys,
    providerId: "planning",
    requiredPermissions: ["project.read"],
  });
}

export function createRaidCommandProvider(context: ApplicationCommandContext) {
  return navigationProvider({
    command: {
      category: "RAID",
      icon: "warning",
      id: "raid.open",
      keywords: ["risks", "assumptions", "issues", "dependencies"],
      navigationTarget: context.projectId
        ? `/projects/${context.projectId}/raid`
        : "/raid",
      subtitle: context.projectId
        ? "Open RAID for the current project"
        : "Open the cross-project RAID register",
      title: "Go to RAID",
    },
    permissionKeys: context.permissionKeys,
    providerId: "raid",
    requiredPermissions: ["raid.read"],
  });
}

export function createNavigationCommandProviders(
  context: ApplicationCommandContext,
) {
  return [
    createDashboardCommandProvider(context),
    createPortfolioCommandProvider(context),
    createProjectsCommandProvider(context),
    createPlanningCommandProvider(context),
    createRaidCommandProvider(context),
  ];
}
