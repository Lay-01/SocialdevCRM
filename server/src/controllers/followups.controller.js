import followUpsService from "../services/followups.service.js";

async function list(_request, response, next) {
  try {
    response.json(await followUpsService.listFollowUps());
  } catch (error) {
    next(error);
  }
}

async function complete(request, response, next) {
  try {
    response.json(await followUpsService.completeFollowUp(request.params.id));
  } catch (error) {
    next(error);
  }
}

async function update(request, response, next) {
  try {
    response.json(
      await followUpsService.updateFollowUp(request.params.id, request.validated)
    );
  } catch (error) {
    next(error);
  }
}

async function remove(request, response, next) {
  try {
    response.json(await followUpsService.deleteFollowUp(request.params.id));
  } catch (error) {
    next(error);
  }
}

async function schedule(request, response, next) {
  try {
    const followUp = await followUpsService.scheduleFollowUp(request.validated);
    response.status(201).json(followUp);
  } catch (error) {
    next(error);
  }
}

export default { list, complete, update, remove, schedule };
