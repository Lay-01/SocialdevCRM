import { Router } from "express";
import healthRoutes from "./health.routes.js";
import authRoutes from "./auth.routes.js";
import altchaRoutes from "./altcha.routes.js";
import leadsRoutes from "./leads.routes.js";
import followUpsRoutes from "./followups.routes.js";
import projectsRoutes from "./projects.routes.js";
import paymentsRoutes from "./payments.routes.js";
import expensesRoutes from "./expenses.routes.js";
import crmRoutes from "./crm.routes.js";
import aiProviderRoutes from "./ai-provider.routes.js";
import assistantRoutes from "./assistant.routes.js";
import teamRoutes from "./team.routes.js";
import { requireAuth } from "../middleware/auth.js";
import { sessionTimeoutMiddleware } from "../middleware/session-timeout.js";

const apiRouter = Router();

// Liveness probe stays open so monitoring can report DB configuration state:
apiRouter.use("/health", healthRoutes);

// Auth endpoints (public login/captcha/reset + protected change-password inside):
apiRouter.use("/auth", authRoutes);
apiRouter.use("/altcha", altchaRoutes);

// Protected routes:
apiRouter.use(requireAuth);
apiRouter.use(sessionTimeoutMiddleware);

apiRouter.use("/leads", leadsRoutes);
apiRouter.use("/follow-ups", followUpsRoutes);
apiRouter.use("/projects", projectsRoutes);
apiRouter.use("/payments", paymentsRoutes);
apiRouter.use("/expenses", expensesRoutes);
apiRouter.use("/", crmRoutes); // /clients, /finance, /dashboard/metrics, /analytics
apiRouter.use("/ai-provider", aiProviderRoutes); // AI provider configuration & generation
apiRouter.use("/assistant", assistantRoutes); // read-only CRM Assistant (rate limited)
apiRouter.use("/team", teamRoutes); // Team & user management (owner-only) + /team/me

export default apiRouter;
