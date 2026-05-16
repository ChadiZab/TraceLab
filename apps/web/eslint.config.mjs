import tracelab from '@tracelab/eslint-config';

export default [
  ...tracelab,
  {
    ignores: ['.next/**'],
  },
];
