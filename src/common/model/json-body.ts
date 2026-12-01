import { z } from 'zod'

export const jsonBodySchema = z.string().transform((body, ctx) => {
  try {
    return JSON.parse(body) as unknown
  } catch {
    ctx.addIssue({ code: 'custom', message: 'body is not valid JSON' })
    return z.NEVER
  }
})
