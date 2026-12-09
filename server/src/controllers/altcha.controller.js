import { createAltchaChallenge } from "../services/altcha.service.js";

async function challenge(request, response, next) {
  try {
    response.json(await createAltchaChallenge());
  } catch (error) {
    next(error);
  }
}

export default { challenge };
