// AssetVault UI — ESLint 9 flat config (tarayici, guven odakli minimum set)
import globals from "globals";

export default [
  {
    files: ["app/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser },
    },
    rules: {
      "no-undef": "error",
      // catch (e) bloklari kasitli olarak sessiz yutma icin kullanilir
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }],
      "no-var": "error",
      eqeqeq: ["error", "smart"],
      "no-eq-null": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
    },
  },
];
