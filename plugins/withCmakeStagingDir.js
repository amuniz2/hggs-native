// plugins/withCmakeStagingDir.js
const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withCmakeStagingDir(config, customPath = 'C:/cxx') {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') {
      throw new Error('withCmakeStagingDir only supports Groovy build.gradle files.');
    }

    const buildGradle = config.modResults.contents;
    const stagingBlock = `    externalNativeBuild {
        cmake {
            buildStagingDirectory = file("${customPath}")
        }
    }`;

    // Avoid duplicating the block if prebuild is run without --clean
    if (!buildGradle.includes('buildStagingDirectory')) {
      config.modResults.contents = buildGradle.replace(
        /android\s*\{/,
        `android {\n${stagingBlock}\n`
      );
    }

    return config;
  });
};
