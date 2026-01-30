#!/usr/bin/env node

/**
 * Migration Verification Script
 * Run this script to verify the AWS to Hostinger migration is complete
 * Usage: node verify-migration.js
 */

const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

console.log(chalk.cyan('\n================================'));
console.log(chalk.cyan('AWS to Hostinger Migration Verification'));
console.log(chalk.cyan('================================\n'));

let passCount = 0;
let failCount = 0;
const errors = [];

// Helper functions
function check(description, condition, details = '') {
    if (condition) {
        console.log(chalk.green('✓'), description);
        passCount++;
    } else {
        console.log(chalk.red('✗'), description);
        if (details) {
            console.log(chalk.gray('  Details:', details));
        }
        failCount++;
        errors.push(description);
    }
}

// 1. Check file existence
console.log(chalk.yellow('\n📁 Checking files...\n'));

const filesToCheck = [
    { path: 'config/multer.js', name: 'Multer configuration' },
    { path: 'config/express.js', name: 'Express configuration' },
    { path: 'config/uploadHelper.js', name: 'Upload helper utility' },
    { path: 'config/env/development.json', name: 'Development config' },
    { path: 'config/env/production.json', name: 'Production config' },
    { path: 'config/env/staging.json', name: 'Staging config' },
];

filesToCheck.forEach(file => {
    const exists = fs.existsSync(file.path);
    check(file.name, exists, exists ? '' : `File not found: ${file.path}`);
});

// 2. Check content updates
console.log(chalk.yellow('\n🔍 Checking code updates...\n'));

try {
    const multerContent = fs.readFileSync('config/multer.js', 'utf8');
    check('AWS SDK removed from multer.js', !multerContent.includes('aws-sdk'), 'Still contains aws-sdk');
    check('multerS3 removed from multer.js', !multerContent.includes('multer-s3'), 'Still contains multer-s3');
    check('Multer diskStorage used', multerContent.includes('multer.diskStorage'), 'diskStorage not found');
    check('uploadHelper created', multerContent.includes('uploadHelper'), 'uploadHelper not integrated');
} catch (err) {
    check('Read multer.js', false, err.message);
}

try {
    const expressContent = fs.readFileSync('config/express.js', 'utf8');
    check('Upload route configured', expressContent.includes('/uploads'), 'No /uploads route');
    check('Upload directory creation', expressContent.includes('uploadsDir'), 'No upload dir creation');
} catch (err) {
    check('Read express.js', false, err.message);
}

// 3. Check configuration files
console.log(chalk.yellow('\n⚙️  Checking configurations...\n'));

try {
    const devConfig = JSON.parse(fs.readFileSync('config/env/development.json', 'utf8'));
    check('Development: Storage config added', devConfig.storage !== undefined, 'No storage config');
    check('Development: AWS config removed', devConfig.aws === undefined, 'AWS config still present');
} catch (err) {
    check('Parse development.json', false, err.message);
}

try {
    const prodConfig = JSON.parse(fs.readFileSync('config/env/production.json', 'utf8'));
    check('Production: Storage config added', prodConfig.storage !== undefined, 'No storage config');
    check('Production: AWS config removed', prodConfig.aws === undefined, 'AWS config still present');
} catch (err) {
    check('Parse production.json', false, err.message);
}

try {
    const stagingConfig = JSON.parse(fs.readFileSync('config/env/staging.json', 'utf8'));
    check('Staging: Storage config added', stagingConfig.storage !== undefined, 'No storage config');
    check('Staging: AWS config removed', stagingConfig.aws === undefined, 'AWS config still present');
} catch (err) {
    check('Parse staging.json', false, err.message);
}

// 4. Check helper file
console.log(chalk.yellow('\n🛠️  Checking helper utilities...\n'));

try {
    const helperContent = fs.readFileSync('config/uploadHelper.js', 'utf8');
    check('ensureUploadDirectories function', helperContent.includes('ensureUploadDirectories'), 'Function not found');
    check('getFileUrl function', helperContent.includes('getFileUrl'), 'Function not found');
    check('deleteFile function', helperContent.includes('deleteFile'), 'Function not found');
    check('cleanupOldFiles function', helperContent.includes('cleanupOldFiles'), 'Function not found');
} catch (err) {
    check('Read uploadHelper.js', false, err.message);
}

// 5. Check documentation
console.log(chalk.yellow('\n📚 Checking documentation...\n'));

const docFiles = [
    { path: 'HOSTINGER_MIGRATION_GUIDE.md', name: 'Migration Guide' },
    { path: 'FILE_UPLOAD_INTEGRATION_GUIDE.md', name: 'Integration Guide' },
    { path: 'MIGRATION_CHECKLIST.md', name: 'Migration Checklist' },
    { path: 'DEPENDENCIES_REFERENCE.md', name: 'Dependencies Reference' },
    { path: 'AWS_HOSTINGER_MIGRATION_SUMMARY.md', name: 'Migration Summary' },
];

docFiles.forEach(file => {
    const exists = fs.existsSync(file.path);
    check(file.name, exists, exists ? '' : `File not found: ${file.path}`);
});

// 6. Check for S3 references (should be removed)
console.log(chalk.yellow('\n🔎 Checking for remaining S3 references...\n'));

const filesToScan = [
    'config/multer.js',
    'config/express.js'
];

filesToScan.forEach(file => {
    try {
        const content = fs.readFileSync(file, 'utf8');
        const hasS3 = content.includes('s3.putObject') || content.includes('s3.upload') || content.includes('AWS.config');
        check(`${file}: No S3 API calls`, !hasS3, 'Still contains S3 API calls');
    } catch (err) {
        // File might not exist, skip
    }
});

// 7. Check dependencies in package.json
console.log(chalk.yellow('\n📦 Checking package.json...\n'));

try {
    const pkgJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const hasMullet = pkgJson.dependencies && pkgJson.dependencies.multer;
    const hasAwsSdk = pkgJson.dependencies && pkgJson.dependencies['aws-sdk'];
    const hasMulterS3 = pkgJson.dependencies && pkgJson.dependencies['multer-s3'];
    
    check('Multer dependency exists', hasMullet, 'Multer not in dependencies');
    check('AWS SDK removed from dependencies', !hasAwsSdk, 'aws-sdk should be removed');
    check('Multer-S3 removed from dependencies', !hasMulterS3, 'multer-s3 should be removed');
} catch (err) {
    check('Read package.json', false, err.message);
}

// Summary
console.log(chalk.yellow('\n================================'));
console.log(chalk.yellow('Summary'));
console.log(chalk.yellow('================================\n'));

console.log(chalk.green(`✓ Passed: ${passCount}`));
console.log(chalk.red(`✗ Failed: ${failCount}`));

if (failCount > 0) {
    console.log(chalk.red('\nFailed checks:'));
    errors.forEach(err => {
        console.log(chalk.red('  -', err));
    });
    console.log(chalk.yellow('\nPlease review the documentation and address these issues.\n'));
    process.exit(1);
} else {
    console.log(chalk.green('\n✅ All checks passed! Migration is complete.\n'));
    console.log(chalk.cyan('Next steps:'));
    console.log(chalk.cyan('  1. Run: npm install'));
    console.log(chalk.cyan('  2. Run: npm start'));
    console.log(chalk.cyan('  3. Test file uploads'));
    console.log(chalk.cyan('  4. Follow MIGRATION_CHECKLIST.md for deployment\n'));
    process.exit(0);
}
