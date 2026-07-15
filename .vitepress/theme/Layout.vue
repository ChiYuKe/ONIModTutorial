<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import ModificationHistory from './components/ModificationHistory.vue'
</script>

<template>
  <DefaultTheme.Layout>
    <template #doc-footer-before>
      <ModificationHistory />
    </template>
  </DefaultTheme.Layout>
</template>
