const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*", ".expo/*", "node_modules/*", "ios/*", "android/*", "scripts/*"],
  },
  {
    /**
     * Design system integrity, in ONE block.
     *
     * Flat config replaces a rule rather than merging it when a later block
     * names the same rule, so splitting these across two blocks silently drops
     * whichever came first. They were split once and the Text restriction
     * stopped firing entirely, which is why they are together now.
     */
    files: ["src/**/*.{ts,tsx}"],
    // Type is the one place allowed to reach the raw Text primitive, haptics
    // the one place allowed to import expo-haptics, and ThemeProvider the one
    // place allowed to read the OS colour scheme.
    ignores: ["src/lib/haptics.ts", "src/components/Type.tsx", "src/theme/ThemeProvider.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react-native",
              importNames: ["Text"],
              message: "Use @/components/Type so the type scale and theme tones are applied.",
            },
            {
              name: "expo-haptics",
              message: "Use the wrapper in @/lib/haptics, which gates on the user setting.",
            },
          ],
        },
      ],
    },
  },
  {
    /**
     * Alignment. Center is the default across the app and left alignment is a
     * deliberate, visible exception, not something that creeps in.
     *
     * Text already defaults to center, so this catches the case where someone
     * overrides it inline.
     */
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Property[key.name='textAlign'] Literal[value='left']",
          message:
            "Center is the default. If this genuinely needs left alignment, pass align='left' on Text and say why in a comment.",
        },
        {
          selector: "Property[key.name='textAlign'] Literal[value='justify']",
          message: "Justified text is not part of the type system here.",
        },
      ],
    },
  },
]);
