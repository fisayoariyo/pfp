import { handleCommunityRequest } from '../server/community-api.mjs'

export default function handler(req, res) {
  return handleCommunityRequest(req, res)
}
