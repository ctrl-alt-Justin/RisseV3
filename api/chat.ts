import type { IncomingMessage, ServerResponse } from 'node:http'
import { serveTutor } from '../server/tutor.ts'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return serveTutor(req, res, process.env)
}
