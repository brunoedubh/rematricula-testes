import type { StudentSearchRequest, Aluno, AlunoIndicadoresMatricula, DatabricksConfig, DatabricksQueryResponse } from '../../types'

/**
 * Cliente para integração com Databricks SQL
 * Usa o Databricks SQL Statement Execution API
 * Docs: https://docs.databricks.com/api/workspace/statementexecution
 */

/**
 * Escapa caracteres especiais para prevenir SQL Injection
 * Remove caracteres perigosos e escapa aspas simples
 */
function sanitizeString(input: string): string {
  // Remove caracteres perigosos e escapa aspas simples
  return input
    .replace(/'/g, "''")  // Escapa aspas simples (padrão SQL)
    .replace(/;/g, '')     // Remove ponto e vírgula
    .replace(/--/g, '')    // Remove comentários SQL
    .replace(/\/\*/g, '')  // Remove início de comentário de bloco
    .replace(/\*\//g, '')  // Remove fim de comentário de bloco
    .replace(/xp_/gi, '')  // Remove comandos extended stored procedures
}

/**
 * Valida e sanitiza um número inteiro
 * Retorna null se inválido
 */
function sanitizeNumber(input: string | number | undefined): number | null {
  if (input === undefined || input === null || input === '') {
    return null
  }

  const num = typeof input === 'string' ? parseInt(input, 10) : input

  // Valida se é um número válido e não é NaN
  if (isNaN(num) || !isFinite(num)) {
    return null
  }

  return num
}

/**
 * Foto materializada da sb_jira.wv_alunos_rem, reconstruída por um Job no Databricks
 * (database/tb_alunos_rem.sql). A view guarda as regras; o app só lê a tabela.
 */
export const TABELA_ALUNOS_REM = 'sb_jira.tb_alunos_rem'

/**
 * Indicadores de matrícula de um aluno no período, já calculados na tabela.
 * Agregado: devolve sempre uma linha, com 'N' quando o aluno não está na tabela.
 */
export function buildStudentDetailsQuery(codAluno: number, codPeriodoLetivo: number): string {
  return `
    SELECT
      COALESCE(MAX(IND_CONFIRMADO_OFERTA_PRINC), 'N') AS IND_CONFIRMADO_OFERTA_PRINC,
      COALESCE(MAX(IND_POSSUI_HORARIO), 'N') AS IND_POSSUI_HORARIO
    FROM ${TABELA_ALUNOS_REM}
    WHERE COD_ALUNO = ${Math.trunc(codAluno)}
      AND COD_PERIODO_LETIVO = ${Math.trunc(codPeriodoLetivo)}
  `.trim()
}

/**
 * Constrói a query SQL para busca de alunos de forma segura
 * Baseado na tabela alunos_rematricula conforme PLAN.md
 * Usa sanitização para prevenir SQL Injection
 */
export function buildStudentSearchQuery(searchParams: StudentSearchRequest): string {
  const conditions: string[] = []

  // Busca por código do aluno (validar que é número)
  if (searchParams.studentCode) {
    const code = sanitizeNumber(searchParams.studentCode)
    if (code !== null) {
      conditions.push(`COD_ALUNO = ${code}`)
    }
  }

  // Busca por RA (string numérica, pode ter zeros à esquerda)
  if (searchParams.studentRA) {
    // Validar que contém apenas dígitos
    const ra = searchParams.studentRA.toString().trim()
    if (/^\d+$/.test(ra) && ra.length > 0 && ra.length <= 20) {
      conditions.push(`NUM_MATRICULA = '${ra}'`)
    }
  }

  // Busca por termo genérico (nome, CPF) - sanitizar string
  if (searchParams.searchTerm) {
    const term = sanitizeString(searchParams.searchTerm.toLowerCase())
    // Limitar tamanho do termo para evitar ataques de DoS
    if (term.length > 0 && term.length <= 100) {
      conditions.push(`(
        LOWER(NOM_ALUNO) LIKE '%${term}%' OR
        NUM_CPF LIKE '%${term}%'
      )`)
    }
  }

  // Filtro por curso - sanitizar string
  if (searchParams.course) {
    const course = sanitizeString(searchParams.course.toLowerCase())
    if (course.length > 0 && course.length <= 100) {
      conditions.push(`LOWER(NOM_CURSO) LIKE '%${course}%'`)
    }
  }

  // Filtro por status - sanitizar string
  if (searchParams.status) {
    const status = sanitizeString(searchParams.status)
    if (status.length > 0 && status.length <= 50) {
      conditions.push(`DSC_STA_MATRICULA = '${status}'`)
    }
  }

  // Filtro por marca (validar que é número)
  if (searchParams.marca) {
    const marca = sanitizeNumber(searchParams.marca)
    if (marca !== null) {
      conditions.push(`COD_MARCA = ${marca}`)
    }
  }

  // Filtro por categoria de grade (validar que é número)
  if (searchParams.categoriaGrade) {
    const categoria = sanitizeNumber(searchParams.categoriaGrade)
    if (categoria !== null) {
      conditions.push(`COD_CATEGORIA_GRADE = ${categoria}`)
    }
  }

  // Filtro por persona (validar que é número)
  if (searchParams.persona) {
    const persona = sanitizeNumber(searchParams.persona)
    if (persona !== null) {
      conditions.push(`COD_TPO_PERSONA = ${persona}`)
    }
  }

  if (searchParams.IND_CONTRATO_ASSINADO) {
    const indcontassinado = searchParams.IND_CONTRATO_ASSINADO
    if (indcontassinado === 'S' || indcontassinado === 'N') {
      conditions.push(`IND_CONTRATO_ASSINADO = '${indcontassinado}'`)
    }
  }

  if (searchParams.IND_CONTRATO_LIBERADO) {
    const indcontliberado = searchParams.IND_CONTRATO_LIBERADO
    if (indcontliberado === 'S' || indcontliberado === 'N') {
      conditions.push(`IND_CONTRATO_LIBERADO = '${indcontliberado}'`)
    }
  }

  if (searchParams.IND_CALOURO) {
    const indcalouro = searchParams.IND_CALOURO
    if (indcalouro === 'S' || indcalouro === 'N') {
      conditions.push(`IND_CALOURO= '${indcalouro}'`)
    }
  }

  if (searchParams.IND_FORMANDO === 'S' || searchParams.IND_FORMANDO === 'N') {
    conditions.push(`IND_FORMANDO = '${searchParams.IND_FORMANDO}'`)
  }

  if (searchParams.IND_DEPENDENCIA === 'S' || searchParams.IND_DEPENDENCIA === 'N') {
    conditions.push(`IND_DEPENDENCIA = '${searchParams.IND_DEPENDENCIA}'`)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  return `
    SELECT
      COD_ALUNO,
      NUM_MATRICULA,      
      DSC_MARCA,
      COD_MARCA,
      SGL_INSTITUICAO,
      SGL_PERIODO_LETIVO,
      COD_PERIODO_LETIVO,
      NOM_ALUNO,
      NOM_CURSO,
      COD_CAMPUS,
      NOM_TPO_PERSONA,
      DSC_TPO_GRD_CURRICULAR,
      DSC_CATEGORIA_GRADE,
      IND_REG_FINANCEIRO,
      IND_EXECUTOU_LIBERACAO,
      IND_EXECUTOU_PROMOCAO,
      IND_CALOURO,
      IND_MEDICINA,
      COD_CURSO,
      COD_TPO_PERSONA,
      COD_CATEGORIA_GRADE,
      IND_CONTRATO_LIBERADO,
      IND_CONTRATO_ASSINADO,
      NUM_CPF
    FROM ${TABELA_ALUNOS_REM}
    ${whereClause}
    ORDER BY NOM_ALUNO ASC
    LIMIT 10
  `.trim()
}

/**
 * Aguarda a conclusão de uma query no Databricks
 */
export async function waitForQueryCompletion(
  host: string,
  token: string,
  statementId: string,
  maxWaitTime = 120000 // Aumentado para 120 segundos (2 minutos)
): Promise<DatabricksQueryResponse> {
  const startTime = Date.now()
  let attemptCount = 0

  while (Date.now() - startTime < maxWaitTime) {
    attemptCount++
    const elapsed = Date.now() - startTime

    const response = await fetch(`${host}/api/2.0/sql/statements/${statementId}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })

    if (response.ok) {
      const data = await response.json()
      const state = data.status?.state?.toLowerCase()

      console.log(`[DATABRICKS] Query status check #${attemptCount} (${Math.round(elapsed/1000)}s): ${state}`)

      if (state === 'succeeded') {
        console.log(`[DATABRICKS] Query completed in ${Math.round(elapsed/1000)}s`)
        return data
      }

      if (state === 'failed') {
        throw new Error(`Query failed in Databricks: ${data.status?.error?.message || 'Unknown error'}`)
      }

      // Estados: pending, running, succeeded, failed
      if (state === 'pending' || state === 'running') {
        // Aguardar tempo progressivo: 500ms, 1s, 2s, 3s, depois 3s fixo
        const waitTime = attemptCount === 1 ? 500 :
                        attemptCount === 2 ? 1000 :
                        attemptCount === 3 ? 2000 : 3000
        await new Promise(resolve => setTimeout(resolve, waitTime))
        continue
      }
    } else {
      console.error(`[DATABRICKS] Error checking query status (attempt ${attemptCount}):`, response.status)
    }

    // Aguardar 1 segundo antes de tentar novamente
    await new Promise(resolve => setTimeout(resolve, 1000))
  }

  throw new Error(`Query timeout after ${Math.round(maxWaitTime/1000)}s`)
}

/**
 * Faz o parse dos resultados da query do Databricks para objetos Aluno
 */
export function parseStudentResults(data: DatabricksQueryResponse): Aluno[] {

  try {
    if (!data?.result?.data_array) {
      console.warn('No data_array in Databricks response')
      return []
    }    

    return data.result.data_array.map((row: unknown[]) => ({
      COD_ALUNO: row[0],
      NUM_MATRICULA: row[1],
      DSC_MARCA: row[2],
      COD_MARCA: row[3],
      SGL_INSTITUICAO: row[4],
      SGL_PERIODO_LETIVO: row[5],
      COD_PERIODO_LETIVO: row[6],
      NOM_ALUNO: row[7],
      NOM_CURSO: row[8],
      COD_CAMPUS: row[9],
      NOM_TPO_PERSONA: row[10],
      DSC_TPO_GRD_CURRICULAR: row[11],
      DSC_CATEGORIA_GRADE: row[12],
      IND_REG_FINANCEIRO: row[13],
      IND_EXECUTOU_LIBERACAO: row[14],
      IND_EXECUTOU_PROMOCAO: row[15],
      IND_CALOURO: row[16],
      IND_MEDICINA: row[17],
      COD_CURSO: row[18],
      COD_TPO_PERSONA: row[19],
      COD_CATEGORIA_GRADE: row[20],
      IND_CONTRATO_LIBERADO: row[21],
      IND_CONTRATO_ASSINADO: row[22],
      NUM_CPF: row[23]
    }) as Aluno)
  } catch (error) {
    console.error('Error parsing student results:', error)
    return []
  }
}

/**
 * Executa uma query SQL no Databricks e retorna os resultados
 */
export async function executeQuery(
  config: DatabricksConfig,
  token: string,
  query: string,
  parameters?: Record<string, unknown>
): Promise<DatabricksQueryResponse> {
  try {
    console.log('[DATABRICKS] Iniciando execução da query...')
    const startTime = Date.now()

    const response = await fetch(`${config.host}/api/2.0/sql/statements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        statement: query,
        warehouse_id: config.warehouseId,
        catalog: config.catalog,
        schema: config.schema,
        parameters: parameters || {},
        wait_timeout: '50s' // Aumentado para 120 segundos
      })
    })

    const responseTime = Date.now() - startTime
    console.log(`[DATABRICKS] Resposta inicial recebida em ${responseTime}ms`)

    if (!response.ok) {
      const errorData = await response.json()
      console.error('[DATABRICKS] Query failed:', errorData)
      throw new Error(`Falha na consulta ao Databricks: ${errorData.message || 'Unknown error'}`)
    }

    const data = await response.json()
    const state = data.status?.state?.toLowerCase()
    console.log(`[DATABRICKS] Estado inicial da query: ${state}`)

    // Aguardar conclusão da query se necessário
    if (state === 'pending' || state === 'running') {
      console.log('[DATABRICKS] Query ainda processando, aguardando conclusão...')
      return await waitForQueryCompletion(
        config.host,
        token,
        data.statement_id
      )
    }

    if (state === 'succeeded') {
      const totalTime = Date.now() - startTime
      console.log(`[DATABRICKS] Query completou imediatamente em ${totalTime}ms`)
    }

    return data
  } catch (error) {
    console.error('[DATABRICKS] Error executing query:', error)
    throw error
  }
}

/**
 * Busca alunos no Databricks baseado nos parâmetros de busca
 * Função principal que orquestra todo o processo
 */
export async function searchStudentsInDatabricks(
  config: DatabricksConfig,
  searchParams: StudentSearchRequest,
  userEmail: string
): Promise<Aluno[]> {
  try {
    // 1. Obter token de acesso (Databricks usa Personal Access Token diretamente)
    const token = config.token
    if (!token) {
      throw new Error('Databricks token não configurado')
    }

    

    // 2. Construir query
    const query = buildStudentSearchQuery(searchParams)

    console.log(`[DATABRICKS] Executando busca ...`)

    // 3. Executar query
    const data = await executeQuery(config, token, query)

    // 4. Fazer parse dos resultados
    const students = parseStudentResults(data)

    // 5. Log de auditoria
    console.log(`[DATABRICKS] ${userEmail} buscou alunos - ${students.length} resultados encontrados`)

    return students
  } catch (error) {
    console.error('Error searching students in Databricks:', error)
    throw error
  }
}

/**
 * Busca os indicadores de matrícula de um aluno (complemento da lista, ao abrir os detalhes)
 */
export async function searchStudentDetailsInDatabricks(
  config: DatabricksConfig,
  codAluno: number,
  codPeriodoLetivo: number
): Promise<AlunoIndicadoresMatricula> {
  if (!config.token) {
    throw new Error('Databricks token não configurado')
  }
  const data = await executeQuery(config, config.token, buildStudentDetailsQuery(codAluno, codPeriodoLetivo))
  const row = data?.result?.data_array?.[0] as unknown[] | undefined
  if (!row) {
    throw new Error('Consulta de detalhes sem resultado')
  }
  return {
    IND_CONFIRMADO_OFERTA_PRINC: row[0] === 'S' ? 'S' : 'N',
    IND_POSSUI_HORARIO: row[1] === 'S' ? 'S' : 'N'
  }
}

/**
 * Obtém token do Databricks usando Personal Access Token
 * Databricks usa PAT diretamente, não precisa de OAuth flow separado
 */
export async function getDatabricksToken(config: DatabricksConfig): Promise<string | null> {
  try {
    // Databricks usa Personal Access Token (PAT) diretamente
    return config.token
  } catch (error) {
    console.error('Error getting Databricks token:', error)
    return null
  }
}

/**
 * Constrói os parâmetros da query SQL
 */
export function buildQueryParameters(searchParams: StudentSearchRequest): Record<string, unknown> {
  const params: Record<string, unknown> = {}

  if (searchParams.studentCode) {
    params.studentCode = searchParams.studentCode
  }

  if (searchParams.studentRA) {
    params.studentRA = searchParams.studentRA
  }

  if (searchParams.searchTerm) {
    params.searchTerm = `%${searchParams.searchTerm}%`
    params.exactTerm = searchParams.searchTerm
  }

  if (searchParams.course) {
    params.course = `%${searchParams.course}%`
  }

  if (searchParams.status) {
    params.status = searchParams.status
  }

  if (searchParams.marca) {
    params.marca = searchParams.marca
  }

  if (searchParams.persona) {
    params.persona = searchParams.persona
  }

  if (searchParams.categoriaGrade) {
    params.categoriaGrade = searchParams.categoriaGrade
  }

  return params
}

/**
 * Obtém a configuração do Databricks baseada nas variáveis de ambiente
 * Função centralizada usada por todos os endpoints
 */
export function getDatabricksConfig(config: ReturnType<typeof useRuntimeConfig>): DatabricksConfig {
  return {
    host: config.databricksHost,
    token: config.databricksToken,
    warehouseId: config.databricksWarehouseId,
    catalog: config.databricksCatalog || 'hive_metastore',
    schema: config.databricksSchema || 'default'
  }
}

/**
 * Candidato da esteira do e2e: só o que o liberar e o link precisam.
 */
export interface CandidatoE2e {
  COD_ALUNO: number
  COD_CURSO: number
  COD_TPO_PERSONA: number | null
  COD_CAMPUS: number
  COD_PERIODO_LETIVO: number
}

function numeroOuNulo(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null
  const n = Number(valor)
  return Number.isFinite(n) ? n : null
}

/**
 * SQL da busca de candidatos do e2e (o mesmo que a tela mostra em "Filtro SQL").
 * As condições já chegam montadas e validadas (server/utils/e2e/catalogo.ts → perfilParaWhere).
 */
export function sqlCandidatosE2e(conditions: string[], limite: number): string {
  const limiteSeguro = Math.max(1, Math.min(20, Math.trunc(limite)))
  const where = conditions.length > 0 ? `WHERE ${conditions.join('\n  AND ')}` : ''
  return [
    'SELECT COD_ALUNO, COD_CURSO, COD_TPO_PERSONA, COD_CAMPUS, COD_PERIODO_LETIVO,',
    '       COUNT(*) OVER () AS TOTAL',
    `FROM ${TABELA_ALUNOS_REM}`,
    where,
    'ORDER BY rand()',
    `LIMIT ${limiteSeguro}`
  ].filter(Boolean).join('\n')
}

/**
 * Sorteia até `limite` alunos que satisfazem as condições e conta quantos existem no total.
 * As condições já chegam montadas e validadas (server/utils/e2e/catalogo.ts → perfilParaWhere).
 */
export async function searchCandidatesInDatabricks(
  config: DatabricksConfig,
  conditions: string[],
  limite: number
): Promise<{ candidatos: CandidatoE2e[], total: number }> {
  if (!config.token) {
    throw new Error('Databricks token não configurado')
  }
  const query = sqlCandidatosE2e(conditions, limite)

  const data = await executeQuery(config, config.token, query)
  const linhas = data?.result?.data_array ?? []
  const candidatos: CandidatoE2e[] = []
  for (const row of linhas as unknown[][]) {
    const aluno = numeroOuNulo(row[0])
    const curso = numeroOuNulo(row[1])
    const campus = numeroOuNulo(row[3])
    const periodo = numeroOuNulo(row[4])
    if (aluno === null || curso === null || campus === null || periodo === null) continue
    candidatos.push({
      COD_ALUNO: aluno,
      COD_CURSO: curso,
      COD_TPO_PERSONA: numeroOuNulo(row[2]),
      COD_CAMPUS: campus,
      COD_PERIODO_LETIVO: periodo
    })
  }
  const total = numeroOuNulo((linhas[0] as unknown[] | undefined)?.[5]) ?? 0
  return { candidatos, total }
}
