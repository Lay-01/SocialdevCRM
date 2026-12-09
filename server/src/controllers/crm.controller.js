import clientsService from "../services/clients.service.js";
import metricsService from "../services/metrics.service.js";

async function list(_request, response, next) {
  try {
    response.json(await clientsService.listClients());
  } catch (error) {
    next(error);
  }
}

async function update(request, response, next) {
  try {
    response.json(await clientsService.updateClient(request.params.id, request.validated));
  } catch (error) {
    next(error);
  }
}

async function finance(_request, response, next) {
  try {
    response.json(await clientsService.getFinanceSummary());
  } catch (error) {
    next(error);
  }
}

async function dashboard(request, response, next) {
  try {
    const metrics = await metricsService.getDashboardMetrics();
    response.json(metricsService.filterDashboardMetrics(metrics, request.user));
  } catch (error) {
    next(error);
  }
}

async function analytics(request, response, next) {
  try {
    response.json(await metricsService.getAnalytics(request.validated));
  } catch (error) {
    next(error);
  }
}

async function resetAll(_request, response, next) {
  try {
    response.json(await clientsService.resetAllData());
  } catch (error) {
    next(error);
  }
}

export default { list, update, finance, dashboard, analytics, resetAll };
