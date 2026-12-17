import { handleNotesRequest } from '../server/notes-api.mjs'

export default function handler(req, res) {
  return handleNotesRequest(req, res)
}
