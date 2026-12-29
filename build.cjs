const { readFileSync, existsSync, mkdirSync, writeFileSync } = require('fs')
const { join } = require('path')

// Read tokens
const tokensPath = join(__dirname, 'src', 'tokens.json');
const tokens = JSON.parse(readFileSync(tokensPath, 'utf8'));

// Create dist directory
const distDir = join(__dirname, 'dist');
if (!existsSync(distDir)) {
  mkdirSync(distDir, { recursive: true });
}

/**
 * Flatten nested object into dot notation keys
 * Example: { colors: { primary: { 500: '#007cff' } } }
 * becomes: { 'colors.primary.500': '#007cff' }
 */
function flattenTokens(obj, prefix = '') {
  let result = {};

  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key;

    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      Object.assign(result, flattenTokens(value, newKey));
    } else {
      result[newKey] = value;
    }
  }

  return result;
}

/**
 * Convert dot notation to kebab-case CSS variable name
 * Example: 'colors.primary.500' becomes '--altrex-colors-primary-500'
 */
function toCssVarName(key) {
  return `--altrex-${key.replace(/\./g, '-')}`;
}

// Generate CSS variables
function generateCSS(tokens) {
  const flattened = flattenTokens(tokens);

  let css = '/**\n';
  css += ' * Altrex Design System Tokens\n';
  css += ' * Generated automatically - do not edit\n';
  css += ' */\n\n';
  css += ':root {\n';

  for (const [key, value] of Object.entries(flattened)) {
    css += `  ${toCssVarName(key)}: ${value};\n`;
  }

  css += '}\n';

  return css;
}

// The three JS exports: nested tokens, flattened tokens and the CSS variable name of each.
function jsExports(tokens) {
  const flattened = flattenTokens(tokens);
  const cssVarNames = {};
  for (const key of Object.keys(flattened)) {
    cssVarNames[key] = toCssVarName(key);
  }
  return { tokens, flatTokens: flattened, cssVarNames };
}

const JS_HEADER = '/**\n * Altrex Design System Tokens\n * Generated automatically - do not edit\n */\n\n';

// ES module build (dist/tokens.js)
function generateJS(tokens) {
  let js = JS_HEADER;
  for (const [name, value] of Object.entries(jsExports(tokens))) {
    js += `export const ${name} = ${JSON.stringify(value, null, 2)};\n\n`;
  }
  return js;
}

// CommonJS build (dist/tokens.cjs), for require() on Node versions that can't load ES modules
function generateCJS(tokens) {
  let js = JS_HEADER + "'use strict';\n\n";
  for (const [name, value] of Object.entries(jsExports(tokens))) {
    js += `exports.${name} = ${JSON.stringify(value, null, 2)};\n\n`;
  }
  return js;
}

// Type declarations with the real token tree, so e.g. tokens.brands.mealPlanner.primitive.green['600'] type-checks
function generateTokensDts(tokens) {
  const flatKeys = Object.entries(flattenTokens(tokens))
    .map(([key, value]) => `  '${key}': ${typeof value === 'number' ? 'number' : 'string'};`)
    .join('\n');
  let dts = JS_HEADER;
  dts += `export declare const tokens: ${buildDtsType(tokens)};\n\n`;
  dts += `export declare const flatTokens: {\n${flatKeys}\n};\n\n`;
  dts += `export declare const cssVarNames: { [K in keyof typeof flatTokens]: string };\n`;
  return dts;
}

// Generate Stylus variables
function generateStylus(tokens) {
  const flattened = flattenTokens(tokens);

  let stylus = '/**\n';
  stylus += ' * Altrex Design System Tokens\n';
  stylus += ' * Generated automatically - do not edit\n';
  stylus += ' */\n\n';

  // Generate Stylus variables with actual values for compile-time operations
  for (const [key, value] of Object.entries(flattened)) {
    const stylusVarName = `$altrex-${key.replace(/\./g, '-')}`;
    stylus += `${stylusVarName} = ${value}\n`;
  }

  stylus += '\n';
  stylus += '// Component-specific tokens\n';
  stylus += '$altrex-border-radius-button-default = $altrex-borderRadius-default\n';
  stylus += '$altrex-border-radius-button-pill = $altrex-borderRadius-full\n\n';

  stylus += '// Typography\n';
  stylus += '$altrex-font-family-body = -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif\n';
  stylus += '$altrex-font-size-body-1 = $altrex-fontSize-base\n';
  stylus += '$altrex-font-size-body-2 = $altrex-fontSize-sm\n';
  stylus += '$altrex-font-size-caption = $altrex-fontSize-xs\n\n';

  stylus += '// Transitions\n';
  stylus += '$altrex-transition-default = 0.2s ease-in-out\n\n';

  stylus += '// Icon size mixins\n';
  stylus += 'altrex-icon-s()\n';
  stylus += '  height: 16px\n';
  stylus += '  width: 16px\n\n';

  stylus += 'altrex-icon-m()\n';
  stylus += '  height: 24px\n';
  stylus += '  width: 24px\n\n';

  stylus += 'altrex-icon-l()\n';
  stylus += '  height: 32px\n';
  stylus += '  width: 32px\n\n';

  stylus += 'altrex-icon-xl()\n';
  stylus += '  height: 48px\n';
  stylus += '  width: 48px\n\n';

  stylus += 'altrex-icon-xxl()\n';
  stylus += '  height: 64px\n';
  stylus += '  width: 64px\n\n';

  // Mobile-first responsive mixins
  stylus += '// Mobile-first breakpoint mixin\n';
  stylus += '// Usage: +above(\'md\') { /* styles */ }\n';
  stylus += 'above(breakpoint)\n';
  stylus += '  @media (min-width: lookup(\'$altrex-breakpoints-\' + breakpoint))\n';
  stylus += '    {block}\n\n';

  stylus += '// Touch-first interaction detection\n';
  stylus += '// Usage: +touch-device() { /* styles */ }\n';
  stylus += 'touch-device()\n';
  stylus += '  @media (hover: none) and (pointer: coarse)\n';
  stylus += '    {block}\n\n';

  stylus += '// Touch target sizing (WCAG 2.1 Level AAA)\n';
  stylus += '// Usage: touch-target() or touch-target(\'comfortable\')\n';
  stylus += 'touch-target(size = \'minimum\')\n';
  stylus += '  min-width: lookup(\'$altrex-touchTarget-\' + size)\n';
  stylus += '  min-height: lookup(\'$altrex-touchTarget-\' + size)\n';
  stylus += '  display: inline-flex\n';
  stylus += '  align-items: center\n';
  stylus += '  justify-content: center\n\n';

  stylus += '// Container with mobile padding\n';
  stylus += '// Usage: container-width() or container-width($altrex-breakpoints-lg)\n';
  stylus += 'container-width(max-width = \'100%\')\n';
  stylus += '  width: 100%\n';
  stylus += '  max-width: max-width\n';
  stylus += '  margin-left: auto\n';
  stylus += '  margin-right: auto\n';
  stylus += '  padding-left: $altrex-spacing-4\n';
  stylus += '  padding-right: $altrex-spacing-4\n\n';
  stylus += '  +above(\'md\')\n';
  stylus += '    padding-left: $altrex-spacing-6\n';
  stylus += '    padding-right: $altrex-spacing-6\n\n';

  stylus += '// Stack to row pattern\n';
  stylus += '// Usage: stack-to-row() or stack-to-row(\'lg\')\n';
  stylus += 'stack-to-row(breakpoint = \'md\')\n';
  stylus += '  display: flex\n';
  stylus += '  flex-direction: column\n';
  stylus += '  gap: $altrex-spacing-4\n\n';
  stylus += '  +above(breakpoint)\n';
  stylus += '    flex-direction: row\n';

  return stylus;
}

// Generate React Native export — brand tokens only, all values are RN-safe (numbers + hex strings)
function generateReactNative(tokens) {
  const { brands } = tokens;

  let js = '/**\n';
  js += ' * Altrex Design System — React Native Tokens\n';
  js += ' * Generated automatically - do not edit\n';
  js += ' * Values are React Native safe: colors are hex strings, sizes are plain numbers.\n';
  js += ' */\n\n';

  for (const [brandKey, brand] of Object.entries(brands)) {
    js += `export const ${brandKey} = ${JSON.stringify(brand, null, 2)};\n\n`;
  }

  js += `export const brands = ${JSON.stringify(brands, null, 2)};\n`;

  return js;
}

function generateReactNativeDts(tokens) {
  const { brands } = tokens;
  let dts = '/**\n';
  dts += ' * Altrex Design System — React Native Tokens\n';
  dts += ' * Generated automatically - do not edit\n';
  dts += ' */\n\n';

  for (const [brandKey, brand] of Object.entries(brands)) {
    dts += `export declare const ${brandKey}: ${buildDtsType(brand)};\n\n`;
  }

  const brandsType = '{\n' + Object.entries(brands).map(([k, v]) => `  ${k}: ${buildDtsType(v)};`).join('\n') + '\n}';
  dts += `export declare const brands: ${brandsType};\n`;

  return dts;
}

function buildDtsType(obj, indent = '') {
  if (typeof obj === 'string') return 'string';
  if (typeof obj === 'number') return 'number';
  const inner = Object.entries(obj)
    .map(([k, v]) => {
      const key = /^\d/.test(k) ? `'${k}'` : k;
      return `${indent}  ${key}: ${buildDtsType(v, indent + '  ')};`;
    })
    .join('\n');
  return `{\n${inner}\n${indent}}`;
}

// Write files
const cssContent = generateCSS(tokens);
writeFileSync(join(distDir, 'tokens.css'), cssContent);

const jsContent = generateJS(tokens);
writeFileSync(join(distDir, 'tokens.js'), jsContent);

const stylusContent = generateStylus(tokens);
writeFileSync(join(distDir, 'tokens.styl'), stylusContent);

const rnContent = generateReactNative(tokens);
writeFileSync(join(distDir, 'react-native.js'), rnContent);

const rnDtsContent = generateReactNativeDts(tokens);
writeFileSync(join(distDir, 'react-native.d.ts'), rnDtsContent);

// ES module and CommonJS entry points, each with its declarations
writeFileSync(join(distDir, 'tokens.cjs'), generateCJS(tokens));
const tokensDts = generateTokensDts(tokens);
writeFileSync(join(distDir, 'tokens.d.ts'), tokensDts);
writeFileSync(join(distDir, 'tokens.d.cts'), tokensDts);

writeFileSync(join(distDir, 'index.js'), `export * from './tokens.js';\n`);
writeFileSync(join(distDir, 'index.cjs'), `'use strict';\n\nmodule.exports = require('./tokens.cjs');\n`);
writeFileSync(join(distDir, 'index.d.ts'), `export * from './tokens.js';\n`);
writeFileSync(join(distDir, 'index.d.cts'), `export * from './tokens.cjs';\n`);

console.log('✓ Build complete!');
console.log(`  Generated ${Object.keys(flattenTokens(tokens)).length} design tokens`);
console.log(`  → dist/tokens.css`);
console.log(`  → dist/tokens.js, dist/tokens.cjs`);
console.log(`  → dist/tokens.styl`);
console.log(`  → dist/tokens.d.ts, dist/tokens.d.cts`);
console.log(`  → dist/react-native.js`);
console.log(`  → dist/react-native.d.ts`);
console.log(`  → dist/index.js, dist/index.cjs (+ .d.ts, .d.cts)`);
