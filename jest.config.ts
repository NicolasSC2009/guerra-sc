export default {
  testEnvironment: "node",
  testRegex: "/tests/.*\\.(test|spec)?\\.(ts|tsx)$",
  // pastas geradas (copias do projeto para upload) e builds
  testPathIgnorePatterns: [
    "/node_modules/",
    "<rootDir>/upload-github/",
    "<rootDir>/build/",
    "<rootDir>/dist/",
    "<rootDir>/static/",
  ],
  modulePathIgnorePatterns: ["<rootDir>/upload-github/"],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  extensionsToTreatAsEsm: [".ts"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        useESM: true,
        tsconfig: "tsconfig.jest.json",
      },
    ],
  },
  transformIgnorePatterns: ["node_modules/(?!(node:)/)"],
  preset: "ts-jest/presets/default-esm",
};
