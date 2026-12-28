-- =====================================================================================
-- SB_JIRA.TB_ALUNOS_REM — foto materializada da SB_JIRA.WV_ALUNOS_REM
--
-- A view continua sendo a definição das regras (quem entra, indicadores). O app não lê a
-- view: busca, detalhes do aluno e esteira do e2e leem a tabela (server/utils/databricks.ts,
-- TABELA_ALUNOS_REM). Um Databricks Job reconstrói a tabela (passo 2) depois da carga do
-- DBSIAF/DBRENOVAR. Atualizar mais vezes do que a carga não traz dado novo: conferir quando
-- as origens mudam com DESCRIBE HISTORY DBSIAF.MATRICULA (e ASS_CONTRATO, ALUNO_PERSONA_MATRICULA).
-- =====================================================================================


-- -------------------------------------------------------------------------------------
-- 1) View (rodar quando a regra mudar)
--
-- Mesma regra da versão anterior, sem os LEFT JOIN que nenhuma coluna usa
-- (STATUS_MATRICULA, DISCIPLINA x2, MATRICULA_DISC_ORIGINAL, DISCIPLINA_TIPO, TIPO_DISCIPLINA).
-- LEFT JOIN não tira linha, só multiplica as de MATRICULA, e todo indicador é MAX(...):
-- o resultado é o mesmo, com menos linhas para agregar. Conferir com o passo 4 antes de trocar.
-- CAMPUS e PERIODO_LETIVO (PLE) ficam: são JOIN, filtram aluno sem cadastro.
-- -------------------------------------------------------------------------------------
CREATE OR REPLACE VIEW SB_JIRA.WV_ALUNOS_REM AS
SELECT CAST(ALU.COD_ALUNO AS INTEGER) AS COD_ALUNO,
      ALU.NUM_MATRICULA,
      MAI.DSC_MARCA,
      CAST(MAI.COD_MARCA AS INTEGER) AS COD_MARCA,
      INE.SGL_INSTITUICAO,
      PEL.SGL_PERIODO_LETIVO,
      CAST(PEL.COD_PERIODO_LETIVO AS INTEGER) AS COD_PERIODO_LETIVO,
      ALU.NOM_ALUNO,
      ALU.NUM_CPF,
      CUR.NOM_CURSO,
      CAST(ALU.COD_CAMPUS AS INTEGER) AS COD_CAMPUS,
      TPM.NOM_TPO_PERSONA,
      TGC.DSC_TPO_GRD_CURRICULAR,
      CGC.DSC_CATEGORIA_GRADE,
      ALU.IND_REG_FINANCEIRO,
      APL.IND_EXECUTOU_LIBERACAO,
      APL.IND_EXECUTOU_PROMOCAO,
      CASE
        WHEN APL.COD_PERIODO_LETIVO = ALU.COD_PERIODO_ENTRADA THEN 'S'
        ELSE 'N'
      END AS IND_CALOURO,
      CASE
        WHEN CUR.COD_GRP_CURSO = 95 THEN 'S'
        ELSE 'N'
      END AS IND_MEDICINA,
      CAST(CUR.COD_CURSO AS INTEGER) AS COD_CURSO,
      CAST(TPM.COD_TPO_PERSONA AS INTEGER) AS COD_TPO_PERSONA,
      CAST(CGC.COD_CATEGORIA_GRADE AS INTEGER) AS COD_CATEGORIA_GRADE,
      MAX((SELECT DECODE(COUNT(1),0,'N','S')
        FROM DBSIAF.MATRICULA                       MAT1
        WHERE MAT1.COD_ALUNO = APL.COD_ALUNO
              AND MAT1.COD_PERIODO_LETIVO = APL.COD_PERIODO_LETIVO
              AND MAT1.COD_STA_MATRICULA = 5
              AND TLD.IND_OFERTA_PRINCIPAL = 'S'
              AND TLD.COD_TPO_LIBERACAO NOT IN (35,36,37,38,40,41,42)
      )) IND_CONFIRMADO_OFERTA_PRINC,
      MAX((SELECT DECODE(COUNT(1),0,'N','S')
        FROM DBSIAF.COMPONENTE_OFERTA          CPO1
              JOIN DBSIAF.DISCIPLINA_TIPO       DCT1 ON DCT1.COD_DISCIPLINA = CPO1.COD_DISCIPLINA
        WHERE CPO1.COD_OFERTA_MODULO = APL.COD_OFERTA_MODULO
              AND DCT1.DAT_FINAL IS NULL
              AND DCT1.COD_TPO_DISCIPLINA = 107
      )) IND_OFERTA_UCDP,
      MAX((SELECT DECODE(COUNT(1),0,'N','S')
        FROM DBSIAF.COMPONENTE_OFERTA          CPO1
              JOIN DBSIAF.DISCIPLINA_TIPO       DCT1 ON DCT1.COD_DISCIPLINA = CPO1.COD_DISCIPLINA
        WHERE CPO1.COD_OFERTA_MODULO = APL.COD_OFERTA_MODULO
              AND DCT1.DAT_FINAL IS NULL
              AND DCT1.COD_TPO_DISCIPLINA = 99
      )) IND_OFERTA_CORE,
      MAX((SELECT COUNT(DISTINCT NVL(MDO1.COD_DISCIPLINA_GRD,MAT1.COD_DISCIPLINA))
            FROM DBSIAF.MATRICULA                             MAT1
                 LEFT JOIN DBSIAF.MATRICULA_DISC_ORIGINAL     MDO1 ON MDO1.COD_MATRICULA = MAT1.COD_MATRICULA
                 JOIN DBSIAF.TIPO_LIBERACAO_DISCIPLINA        TLD1 ON TLD1.COD_TPO_LIBERACAO = MAT1.COD_TPO_LIBERACAO
           WHERE MAT1.COD_ALUNO = APL.COD_ALUNO
                 AND MAT1.COD_PERIODO_LETIVO = APL.COD_PERIODO_LETIVO
                 AND TLD1.IND_DEPENDENCIA = 'S'
                 AND MAT1.COD_STA_MATRICULA NOT IN (9)
         )) QTDE_DP_NA_MAT,
      MAX((SELECT DECODE(COUNT(1),0,'N','S')
        FROM DBSIAF.CRG_HORARIA_DISCIPLINA CRG
        WHERE CRG.COD_DISCIPLINA = MAT.COD_DISCIPLINA
              AND CRG.IND_POSSUI_HORARIO = 'S'
      )) IND_POSSUI_HORARIO,
      MAX((SELECT DECODE(COUNT(1),0,'N','S')
        FROM DBSIAF.CRG_HORARIA_DISCIPLINA CRG
        WHERE CRG.COD_DISCIPLINA = MAT.COD_DISCIPLINA
              AND CRG.IND_POSSUI_HORARIO = 'N'
      )) IND_NAO_POSSUI_HORARIO,
      MAX((SELECT DECODE(COUNT(1),0,'N','S')
        FROM DBSIAF.ASS_CONTRATO ASS
        WHERE ASS.COD_ALUNO = ALU.COD_ALUNO
              AND ASS.COD_PERIODO_LETIVO = APL.COD_PERIODO_LETIVO
              AND ASS.IND_LIBERADO = 'S'
      )) IND_CONTRATO_LIBERADO,
      MAX((SELECT DECODE(COUNT(1),0,'N','S')
        FROM DBSIAF.ASS_CONTRATO ASS
        WHERE ASS.COD_ALUNO = ALU.COD_ALUNO
              AND ASS.COD_PERIODO_LETIVO = APL.COD_PERIODO_LETIVO
              AND ASS.IND_LIBERADO = 'S'
              AND ASS.DAT_ACEITE IS NOT NULL
      )) IND_CONTRATO_ASSINADO,
      -- "Provável formando" do SIAF: a mesma flag do servico-jornada-estudante e do bloqueio por certificado
      MAX(NVL(ALU.IND_FORMANDO, 'N')) IND_FORMANDO,
      -- Tem DP na matrícula do período, pela regra EhDependencia do servico-rematricula: além de
      -- IND_DEPENDENCIA, conta equivalente (1) e cobrança adicional (21), que a QTDE_DP_NA_MAT não conta
      MAX(CASE
        WHEN (TLD.IND_DEPENDENCIA = 'S' OR MAT.COD_TPO_LIBERACAO IN (1, 21))
             AND MAT.COD_STA_MATRICULA <> 9 THEN 'S'
        ELSE 'N'
      END) IND_DEPENDENCIA
FROM DBSIAF.ALUNO_PERIODO_LETIVO                      APL
JOIN DBSIAF.ALUNO                                ALU ON ALU.COD_ALUNO = APL.COD_ALUNO
JOIN DBSIAF.PERIODO_LETIVO                       PEL ON PEL.COD_PERIODO_LETIVO = APL.COD_PERIODO_LETIVO
                                                        AND PEL.COD_INSTITUICAO = ALU.COD_INSTITUICAO
                                                        AND PEL.COD_PERIODICIDADE = 1
LEFT JOIN DBSIAF.MATRICULA                            MAT ON MAT.COD_ALUNO = APL.COD_ALUNO
                                                        AND MAT.COD_PERIODO_LETIVO = APL.COD_PERIODO_LETIVO
                                                        AND MAT.COD_INSTITUICAO = ALU.COD_INSTITUICAO
LEFT JOIN DBSIAF.TIPO_LIBERACAO_DISCIPLINA            TLD ON TLD.COD_TPO_LIBERACAO = MAT.COD_TPO_LIBERACAO
LEFT JOIN DBRENOVAR.ALUNO_PERSONA_MATRICULA      APM ON APM.COD_ALUNO = APL.COD_ALUNO
                                                        AND APM.COD_PERIODO_LETIVO = APL.COD_PERIODO_LETIVO
LEFT JOIN DBRENOVAR.TIPO_PERSONA_MATRICULA       TPM ON TPM.COD_TPO_PERSONA = APM.COD_TPO_PERSONA
JOIN DBSIAF.CURSO                                CUR ON CUR.COD_CURSO = ALU.COD_CURSO
                                                        AND CUR.COD_INSTITUICAO = ALU.COD_INSTITUICAO
JOIN DBSIAF.CAMPUS                               CAM ON CAM.COD_CAMPUS = ALU.COD_CAMPUS
                                                        AND CAM.COD_INSTITUICAO = ALU.COD_INSTITUICAO
JOIN DBSIAF.TIPO_GRD_CURRICULAR                  TGC ON TGC.COD_TPO_GRD_CURRICULAR = APL.COD_TPO_GRD_CURRICULAR
JOIN DBSIAF.GRADE_CURRICULAR                     GRC ON GRC.COD_GRD_CURRICULAR = ALU.COD_GRD_CURRICULAR
                                                        AND GRC.COD_INSTITUICAO = ALU.COD_INSTITUICAO
JOIN DBSIAF.GRUPO_GRD_CURRICULAR                 GGC ON GGC.COD_GRUPO_GRD_CURRICULAR = GRC.COD_GRUPO_GRD_CURRICULAR
JOIN DBSIAF.CATEGORIA_GRADE_CURRICULAR           CGC ON CGC.COD_CATEGORIA_GRADE = GGC.COD_CATEGORIA_GRADE
JOIN DBSIAF.INSTITUICAO_ENSINO                   INE ON INE.COD_INSTITUICAO = ALU.COD_INSTITUICAO
JOIN DBSIAF.MARCA_INSTITUICAO                    MAI ON MAI.COD_MARCA = INE.COD_MARCA
JOIN DBSIAF.PERIODO_LETIVO                       PLE ON PLE.COD_PERIODO_LETIVO = ALU.COD_PERIODO_ENTRADA
WHERE PEL.IND_FECHADO = 'N'
  AND PEL.IND_LIBERADO = 'S'
  AND PEL.COD_NIV_CURSO = 1
  AND ALU.COD_STA_ALUNO = 1
GROUP BY CAST(ALU.COD_ALUNO AS INTEGER),
      ALU.NUM_MATRICULA,
      MAI.DSC_MARCA,
      CAST(MAI.COD_MARCA AS INTEGER),
      INE.SGL_INSTITUICAO,
      PEL.SGL_PERIODO_LETIVO,
      CAST(PEL.COD_PERIODO_LETIVO AS INTEGER),
      ALU.NOM_ALUNO,
      ALU.NUM_CPF,
      CUR.NOM_CURSO,
      CAST(ALU.COD_CAMPUS AS INTEGER),
      TPM.NOM_TPO_PERSONA,
      TGC.DSC_TPO_GRD_CURRICULAR,
      CGC.DSC_CATEGORIA_GRADE,
      ALU.IND_REG_FINANCEIRO,
      APL.IND_EXECUTOU_LIBERACAO,
      APL.IND_EXECUTOU_PROMOCAO,
      CASE
        WHEN APL.COD_PERIODO_LETIVO = ALU.COD_PERIODO_ENTRADA THEN 'S'
        ELSE 'N'
      END,
      CASE
        WHEN CUR.COD_GRP_CURSO = 95 THEN 'S'
        ELSE 'N'
      END,
      CAST(CUR.COD_CURSO AS INTEGER),
      CAST(TPM.COD_TPO_PERSONA AS INTEGER),
      CAST(CGC.COD_CATEGORIA_GRADE AS INTEGER);


-- -------------------------------------------------------------------------------------
-- 2) Carga da tabela: é isto que o Job roda (tarefa SQL no warehouse do app)
--
-- CREATE OR REPLACE TABLE em Delta é atômico: quem consulta durante a carga lê a versão
-- anterior, nunca a tabela vazia. Carga ruim: DESCRIBE HISTORY SB_JIRA.TB_ALUNOS_REM e
-- RESTORE TABLE SB_JIRA.TB_ALUNOS_REM TO VERSION AS OF <n>.
-- Agenda sugerida (Quartz, America/Sao_Paulo), ajustar à hora da carga das origens:
--   0 0 6,13 * * ?   (6h e 13h)
-- -------------------------------------------------------------------------------------
CREATE OR REPLACE TABLE SB_JIRA.TB_ALUNOS_REM
COMMENT 'Foto da SB_JIRA.WV_ALUNOS_REM, reconstruída por Job. Lida pelo rematricula-testes.'
AS
SELECT V.*, CURRENT_TIMESTAMP() AS DT_ATUALIZACAO
FROM SB_JIRA.WV_ALUNOS_REM V;

OPTIMIZE SB_JIRA.TB_ALUNOS_REM ZORDER BY (COD_ALUNO, COD_PERIODO_LETIVO);


-- -------------------------------------------------------------------------------------
-- 3) Conferência rápida depois da carga
-- -------------------------------------------------------------------------------------
-- SELECT COUNT(*), COUNT(DISTINCT COD_ALUNO), MAX(DT_ATUALIZACAO) FROM SB_JIRA.TB_ALUNOS_REM;


-- -------------------------------------------------------------------------------------
-- 4) Uma vez, ao trocar a view: a versão sem os joins sobrando dá o mesmo resultado?
--    Gravar a foto com a view ANTIGA ainda no ar, trocar a view (passo 1) e comparar.
--    As duas consultas devem voltar 0.
-- -------------------------------------------------------------------------------------
-- CREATE OR REPLACE TABLE SB_JIRA.TB_ALUNOS_REM_CONFERENCIA AS SELECT * FROM SB_JIRA.WV_ALUNOS_REM;  -- view antiga
-- (passo 1)
-- SELECT COUNT(*) FROM (SELECT * FROM SB_JIRA.TB_ALUNOS_REM_CONFERENCIA EXCEPT SELECT * FROM SB_JIRA.WV_ALUNOS_REM);
-- SELECT COUNT(*) FROM (SELECT * FROM SB_JIRA.WV_ALUNOS_REM EXCEPT SELECT * FROM SB_JIRA.TB_ALUNOS_REM_CONFERENCIA);
-- DROP TABLE SB_JIRA.TB_ALUNOS_REM_CONFERENCIA;
