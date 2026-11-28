const fs = require('fs');
const path = require('path');
const https = require('https');

const rootDir = __dirname;
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

// Explicit module load orders
const STYLE_FILES = [
    'base.css',
    'login.css',
    'alerts.css',
    'print-pdf.css',
    'animations.css',
    'security.css'
];

const JS_FILES = [
    'config.js',
    'swal-theme.js',
    'state.js',
    'core.js',
    'router.js',
    'system-seed.js',
    'getters-auth.js',
    'getters-reports.js',
    'getters-finance.js',
    'actions-wallets.js',
    'actions-users-auth.js',
    'helpers-date-format.js',
    'actions-modals.js',
    'actions-transactions.js',
    'actions-archive.js',
    'actions-reports.js',
    'app.js'
];

// Ensure dist directory exists
if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
}

// Helper to download a file
function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, (response) => {
            if (response.statusCode !== 200) {
                reject(new Error(`Failed to download: status ${response.statusCode}`));
                return;
            }
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
        }).on('error', (err) => {
            fs.unlink(dest, () => {});
            reject(err);
        });
    });
}

// Recursively resolve <!-- @include relative/path.html --> directives
function resolveHtmlIncludes(filePath, seen = new Set()) {
    const absPath = path.resolve(filePath);
    if (seen.has(absPath)) {
        throw new Error(`Circular HTML include detected: ${absPath}`);
    }
    seen.add(absPath);

    const baseDir = path.dirname(absPath);
    const content = fs.readFileSync(absPath, 'utf8');

    return content.replace(/^[ \t]*<!--\s*@include\s+([^\s]+)\s*-->[ \t]*$/gm, (match, relTarget) => {
        const targetPath = path.resolve(baseDir, relTarget);
        if (!fs.existsSync(targetPath)) {
            throw new Error(`Missing HTML include "${relTarget}" referenced in ${absPath}`);
        }
        return resolveHtmlIncludes(targetPath, new Set(seen)).replace(/\n$/, '');
    });
}

// Assemble Stylesheet.html from src/styles/
function buildStylesheet() {
    const stylesDir = path.join(srcDir, 'styles');
    const fontsPath = path.join(stylesDir, 'fonts.html');
    const fontsHtml = fs.existsSync(fontsPath) ? fs.readFileSync(fontsPath, 'utf8').trimEnd() : '';

    const cssChunks = STYLE_FILES.map((file) => {
        const filePath = path.join(stylesDir, file);
        if (!fs.existsSync(filePath)) {
            throw new Error(`Missing stylesheet module: ${filePath}`);
        }
        return fs.readFileSync(filePath, 'utf8').trimEnd();
    });

    const assembled = `${fontsHtml}\n\n<style>\n${cssChunks.join('\n\n')}\n</style>\n`;
    fs.writeFileSync(path.join(rootDir, 'Stylesheet.html'), assembled, 'utf8');
    console.log(`Bundled ${STYLE_FILES.length} CSS modules -> Stylesheet.html`);
    return assembled;
}

// Assemble JavaScript.html from src/js/
function buildJavaScript() {
    const jsDir = path.join(srcDir, 'js');
    const jsChunks = JS_FILES.map((file) => {
        const filePath = path.join(jsDir, file);
        if (!fs.existsSync(filePath)) {
            throw new Error(`Missing JavaScript module: ${filePath}`);
        }
        return fs.readFileSync(filePath, 'utf8').trimEnd();
    });

    const assembled = `<script>\n${jsChunks.join('\n\n')}\n</script>\n`;
    fs.writeFileSync(path.join(rootDir, 'JavaScript.html'), assembled, 'utf8');
    console.log(`Bundled ${JS_FILES.length} JS modules -> JavaScript.html`);
    return assembled;
}

// Assemble Index.html from src/html/index.html
function buildHtmlShell() {
    const entryPath = path.join(srcDir, 'html', 'index.html');
    if (!fs.existsSync(entryPath)) {
        throw new Error(`Missing HTML entry file: ${entryPath}`);
    }
    const assembled = resolveHtmlIncludes(entryPath);
    fs.writeFileSync(path.join(rootDir, 'Index.html'), assembled, 'utf8');
    console.log('Bundled HTML partials/views/modals -> Index.html');
    return assembled;
}

async function main() {
    console.log('Starting modular build process for DompetKu...');

    // 1. Setup App Logo & Favicon (SVG + PNG Pipeline)
    const { execSync } = require('child_process');
    const localSvgFavicon = path.join(rootDir, 'favicon.svg');
    const localSvgLogo192 = path.join(rootDir, 'logo-192.svg');
    const localSvgLogo512 = path.join(rootDir, 'logo-512.svg');
    const localPngFavicon = path.join(rootDir, 'favicon.png');
    const localPngLogo192 = path.join(rootDir, 'logo-192.png');
    const localPngLogo512 = path.join(rootDir, 'logo-512.png');
    const localLogo = path.join(rootDir, 'logo.png');
    const logoUrl = 'https://cdn-icons-png.flaticon.com/512/2331/2331970.png'; // fallback icon

    const faviconSvgPath = path.join(distDir, 'favicon.svg');
    const logo192SvgPath = path.join(distDir, 'logo-192.svg');
    const logo512SvgPath = path.join(distDir, 'logo-512.svg');
    const faviconPngPath = path.join(distDir, 'favicon.png');
    const logo192PngPath = path.join(distDir, 'logo-192.png');
    const logo512PngPath = path.join(distDir, 'logo-512.png');

    try {
        if (fs.existsSync(localSvgFavicon)) {
            fs.copyFileSync(localSvgFavicon, faviconSvgPath);
            console.log('Copied favicon.svg to dist');
        }
        if (fs.existsSync(localSvgLogo192)) {
            fs.copyFileSync(localSvgLogo192, logo192SvgPath);
            console.log('Copied logo-192.svg to dist');
        }
        if (fs.existsSync(localSvgLogo512)) {
            fs.copyFileSync(localSvgLogo512, logo512SvgPath);
            console.log('Copied logo-512.svg to dist');
        }

        const genScript = path.join(rootDir, 'generate-icons.js');
        const needsPng = (fs.existsSync(localSvgFavicon) && !fs.existsSync(localPngFavicon)) ||
                         (fs.existsSync(localSvgLogo192) && !fs.existsSync(localPngLogo192)) ||
                         (fs.existsSync(localSvgLogo512) && !fs.existsSync(localPngLogo512));

        if (needsPng && fs.existsSync(genScript)) {
            console.log('Running generate-icons.js to produce PNG icons...');
            try {
                execSync('node generate-icons.js', { cwd: rootDir, stdio: 'inherit' });
            } catch (genErr) {
                console.warn('generate-icons.js execution skipped/failed:', genErr.message);
            }
        }

        if (fs.existsSync(localPngFavicon)) {
            fs.copyFileSync(localPngFavicon, faviconPngPath);
            console.log('Copied favicon.png to dist');
        } else if (fs.existsSync(localLogo)) {
            fs.copyFileSync(localLogo, faviconPngPath);
        }

        if (fs.existsSync(localPngLogo192)) {
            fs.copyFileSync(localPngLogo192, logo192PngPath);
            console.log('Copied logo-192.png to dist');
        } else if (fs.existsSync(localLogo)) {
            fs.copyFileSync(localLogo, logo192PngPath);
        }

        if (fs.existsSync(localPngLogo512)) {
            fs.copyFileSync(localPngLogo512, logo512PngPath);
            console.log('Copied logo-512.png to dist');
        } else if (fs.existsSync(localLogo)) {
            fs.copyFileSync(localLogo, logo512PngPath);
        }

        if (fs.existsSync(localLogo)) {
            fs.copyFileSync(localLogo, path.join(distDir, 'logo.png'));
            console.log('Copied logo.png to dist');
        }
        const localFavIco = path.join(rootDir, 'favicon.ico');
        if (fs.existsSync(localFavIco)) {
            fs.copyFileSync(localFavIco, path.join(distDir, 'favicon.ico'));
            console.log('Copied favicon.ico to dist');
        }

        // Fallback: download if both PNG and SVG icons are missing
        if (!fs.existsSync(logo192PngPath) && !fs.existsSync(logo192SvgPath)) {
            console.log('PWA icons missing. Downloading from fallback URL...');
            await downloadFile(logoUrl, logo512PngPath);
            fs.copyFileSync(logo512PngPath, logo192PngPath);
        }
        if (!fs.existsSync(faviconPngPath) && !fs.existsSync(faviconSvgPath)) {
            if (fs.existsSync(logo192PngPath)) {
                fs.copyFileSync(logo192PngPath, faviconPngPath);
            }
        }

        console.log('PWA icons and favicon setup completed successfully.');
    } catch (err) {
        console.error('Failed to set up PWA icons and favicon:', err.message);
    }

    // 2. Copy manifest.json and sw.js to dist
    const manifestSrc = path.join(rootDir, 'manifest.json');
    const manifestDest = path.join(distDir, 'manifest.json');
    if (fs.existsSync(manifestSrc)) {
        fs.copyFileSync(manifestSrc, manifestDest);
        console.log('Copied manifest.json to dist');
    }

    const swSrc = path.join(rootDir, 'sw.js');
    const swDest = path.join(distDir, 'sw.js');
    if (fs.existsSync(swSrc)) {
        fs.copyFileSync(swSrc, swDest);
        console.log('Copied sw.js to dist');
    }

    // 3. Bundle modular src/ -> root Apps Script files + dist/index.html
    let stylesheetContent = '';
    let javascriptContent = '';
    let htmlContent = '';

    if (fs.existsSync(srcDir)) {
        stylesheetContent = buildStylesheet();
        javascriptContent = buildJavaScript();
        htmlContent = buildHtmlShell();
    } else {
        // Fallback for legacy non-modular root files
        stylesheetContent = fs.readFileSync(path.join(rootDir, 'Stylesheet.html'), 'utf8');
        javascriptContent = fs.readFileSync(path.join(rootDir, 'JavaScript.html'), 'utf8');
        htmlContent = fs.readFileSync(path.join(rootDir, 'Index.html'), 'utf8');
    }

    // Compile dist/index.html
    let compiled = htmlContent
        .replace(/<\?(!?)=\s*include\(['"]Stylesheet['"]\);?\s*\?>/g, () => stylesheetContent.trimEnd())
        .replace(/<\?(!?)=\s*include\(['"]JavaScript['"]\);?\s*\?>/g, () => javascriptContent.trimEnd())
        .replace(/<\?(!?)=\s*serverData\s*\?>/g, () => '{}');

    const outPath = path.join(distDir, 'index.html');
    fs.writeFileSync(outPath, compiled, 'utf8');
    console.log('Saved compiled file to: dist/index.html');

    console.log('Build completed successfully!');
}

main().catch(err => {
    console.error('Build crashed:', err);
    process.exit(1);
});
