<script setup lang="ts">
import type { StudentSearchRequest } from '../../../types'
import type { SelectItem } from '@nuxt/ui'

defineProps<{
  searching: boolean
}>()

const emit = defineEmits<{
  search: []
  clear: []
  'update:searchForm': [value: StudentSearchRequest]
}>()

const searchForm = defineModel<StudentSearchRequest>('searchForm', { required: true })

const marcaOptions = ref<SelectItem[]>([
  { label: 'UNIBH', value: '1' },
  { label: 'UNA', value: '2' },
  { label: 'São Judas', value: '3' },
  { label: 'SOCIESC', value: '4' },
  { label: 'AGES', value: '8' },
  { label: 'FASEH', value: '11' },
  { label: 'UNIFG', value: '12' },
  { label: 'Unisul', value: '13' },
  { label: 'UAM', value: '18' },
  { label: 'MCampos', value: '24' },
  { label: 'UNIFGUA', value: '26' },
  { label: 'FPB', value: '27' },
  { label: 'IBCMED', value: '28' },
  { label: 'CEDEPE', value: '29' },
  { label: 'BSP', value: '30' }
])

const personaOptions = ref<SelectItem[]>([
  { label: 'Maria Eduarda', value: '5' },
  { label: 'João Pedro', value: '8' },
  { label: 'Vera Lucia', value: '7' },
  { label: 'Maria Luiza', value: '10' },
  { label: 'Ricardo', value: '1' },
  { label: 'Julio Cesar', value: '6' }
])

const gradeOptions = ref<SelectItem[]>([
  { label: 'E2A 2.0', value: '5' },
  { label: 'E2A 1.0', value: '2' },
  { label: 'Grades Antigas', value: '3' },
  { label: 'E2A Radial', value: '11' }
])

const contratoAssOptions = ref<SelectItem[]>([
  { label: 'Contrato Aceito', value: 'S' },
  { label: 'Contrato Não aceito', value: 'N' }
])

const contratoLibOptions = ref<SelectItem[]>([
  { label: 'Contrato Liberado', value: 'S' },
  { label: 'Contrato não liberado', value: 'N' }
])

const TipoAlunoOptions = ref<SelectItem[]>([
  { label: 'Calouro', value: 'S' },
  { label: 'Veterano', value: 'N' }
])

const formandoOptions = ref<SelectItem[]>([
  { label: 'Formando', value: 'S' },
  { label: 'Não formando', value: 'N' }
])

const dependenciaOptions = ref<SelectItem[]>([
  { label: 'Com dependência', value: 'S' },
  { label: 'Sem dependência', value: 'N' }
])

function handleSearch() {
  emit('search')
}

function handleClear() {
  emit('clear')
}
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-3">
          <UIcon name="i-heroicons-magnifying-glass" class="h-5 w-5 text-gray-400" />
          <h3 class="font-semibold text-gray-900">Buscar Alunos</h3>
        </div>
        <UBadge color="success" variant="subtle">Ativo</UBadge>
      </div>
    </template>

    <div class="space-y-4">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <UInput
          v-model="searchForm.studentCode"
          placeholder="Código do aluno"
          size="lg"
        >
          <template #leading>
            <UIcon name="i-heroicons-hashtag" class="h-4 w-4 text-gray-400" />
          </template>
        </UInput>
        <UInput
          v-model="searchForm.studentRA"
          placeholder="RA"
          size="lg"
        >
          <template #leading>
            <UIcon name="i-heroicons-hashtag" class="h-4 w-4 text-gray-400" />
          </template>
        </UInput>
        <UInput
          v-model="searchForm.searchTerm"
          placeholder="Nome ou CPF"
          size="lg"
        >
          <template #leading>
            <UIcon name="i-heroicons-user" class="h-4 w-4 text-gray-400" />
          </template>
        </UInput>

        <USelect
          v-model="searchForm.marca"
          :items="marcaOptions"
          size="lg"
          placeholder="Marca"
          clearable
        />

        <UInput
          v-model="searchForm.course"
          placeholder="Curso"
          size="lg"
        >
          <template #leading>
            <UIcon name="i-heroicons-academic-cap" class="h-4 w-4 text-gray-400" />
          </template>
        </UInput>

        <USelect
          v-model="searchForm.categoriaGrade"
          :items="gradeOptions"
          size="lg"
          placeholder="Categoria Grade"
          clearable
        />

        <USelect
          v-model="searchForm.persona"
          :items="personaOptions"
          size="lg"
          placeholder="Persona"
          clearable
        />
        <USelect
          v-model="searchForm.IND_CONTRATO_LIBERADO"
          :items="contratoLibOptions"
          size="lg"
          placeholder="Contrato Liberado"
        />
        <USelect
          v-model="searchForm.IND_CONTRATO_ASSINADO"
          :items="contratoAssOptions"
          size="lg"
          placeholder="Contrato"
          clearable
        />        
        <USelect
          v-model="searchForm.IND_CALOURO"
          :items="TipoAlunoOptions"
          size="lg"
          placeholder="Tipo Aluno"
          clearable
        />
        <USelect
          v-model="searchForm.IND_FORMANDO"
          :items="formandoOptions"
          size="lg"
          placeholder="Formando"
          clearable
        />
        <USelect
          v-model="searchForm.IND_DEPENDENCIA"
          :items="dependenciaOptions"
          size="lg"
          placeholder="Dependência (DP)"
          clearable
        />
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
        <UButton
          :loading="searching"
          size="lg"
          color="primary"
          @click="handleSearch"
        >
          <UIcon name="i-heroicons-magnifying-glass" class="mr-2 h-4 w-4" />
          Buscar
        </UButton>

        <UButton
          variant="outline"
          size="lg"
          color="neutral"
          @click="handleClear"
        >
          <UIcon name="i-heroicons-x-mark" class="mr-2 h-4 w-4" />
          Limpar
        </UButton>
      </div>
    </div>
  </UCard>
</template>
