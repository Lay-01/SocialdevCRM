import leadsService from "../services/leads.service.js";

/** Thin HTTP adapters — validation & business rules live upstream/downstream. */

async function list(request, response, next) {
  try {
    response.json(await leadsService.listLeads(request.validated));
  } catch (error) {
    next(error);
  }
}

async function get(request, response, next) {
  try {
    response.json(await leadsService.getLead(request.params.id));
  } catch (error) {
    next(error);
  }
}

async function create(request, response, next) {
  try {
    const lead = await leadsService.createLead(request.validated);
    response.status(201).json(lead);
  } catch (error) {
    next(error);
  }
}

async function updateStatus(request, response, next) {
  try {
    response.json(
      await leadsService.updateLeadStatus(request.params.id, request.validated)
    );
  } catch (error) {
    next(error);
  }
}

async function addNote(request, response, next) {
  try {
    response.json(await leadsService.addNoteToLead(request.params.id, request.validated.message));
  } catch (error) {
    next(error);
  }
}

async function remove(request, response, next) {
  try {
    response.json(await leadsService.deleteLead(request.params.id));
  } catch (error) {
    next(error);
  }
}

export default { list, get, create, updateStatus, addNote, remove };
