import { z } from 'zod'
import { getSessionFromEvent } from '../../utils/session'
import { findStudentDetails } from '../../repositories/databricksRepository'

const corpoSchema = z.object({
  codigoaluno: z.coerce.number().int().positive(),
  codigoperiodoletivo: z.coerce.number().int().positive()
})

/**
 * Indicadores de matrícula de um aluno (horário e oferta principal).
 * Já vêm calculados na sb_jira.tb_alunos_rem; o modal de detalhes pede ao abrir.
 */
export default defineEventHandler(async (event) => {
  const session = await getSessionFromEvent(event)
  if (!session) {
    throw createError({ statusCode: 401, message: 'Não autenticado' })
  }

  const corpo = corpoSchema.safeParse(await readBody(event))
  if (!corpo.success) {
    throw createError({ statusCode: 400, message: 'Código do aluno e período letivo são obrigatórios' })
  }

  try {
    return await findStudentDetails(corpo.data.codigoaluno, corpo.data.codigoperiodoletivo)
  } catch (error) {
    console.error('Student details error:', error)
    throw createError({ statusCode: 502, message: 'Erro ao buscar detalhes do aluno no Databricks' })
  }
})
