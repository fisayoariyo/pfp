import { handleContactRequest } from '../server/contact-api.mjs'
export default function handler(req, res) {
  return handleContactRequest(req, res)
}
