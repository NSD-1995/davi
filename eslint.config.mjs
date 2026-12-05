import js from '@eslint/js';
import parser from '@typescript-eslint/parser';

export default [
 {ignores:['**/node_modules/**','**/.next*/**','**/dist/**','.tmp/**','output/**','outputs/**']},
 {
  files:['apps/backend/src/**/*.ts','apps/web/**/*.ts','apps/web/**/*.tsx'],
  languageOptions:{parser,parserOptions:{ecmaVersion:'latest',sourceType:'module',ecmaFeatures:{jsx:true}}},
  rules:{...js.configs.recommended.rules,'no-undef':'off','no-unused-vars':'off','no-empty':['error',{allowEmptyCatch:true}]},
 },
 // This existing sanitizer deliberately removes control characters from exports.
 {files:['apps/web/lib/timetable-presentation.ts'],rules:{'no-control-regex':'off'}},
];
