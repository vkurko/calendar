const {execSync} = require('child_process');

const args = process.argv.slice(2);
if (!args.length) {
    console.log('Error: One-time password is missing');
    return;
}

const otp = args[0];
const packages = require('./packages.json');

// A one-time password can expire before all packages are published. The versions that are already published
// are skipped, so the script can simply be run again with a new password.
for (let name of packages) {
    let dir = __dirname + '/../packages/' + name;
    let {name: pkg, version} = require(dir + '/package.json');
    if (published(pkg, version)) {
        console.log(pkg + '@' + version + ' is already published, skipped');
    } else {
        // A pre-release such as 6.0.0-beta.1 is published under its own tag, so that it does not become the latest version
        let tag = version.includes('-') ? ' --tag ' + version.split('-')[1].split('.')[0] : '';
        execSync('npm publish --access public' + tag + ' --otp=' + otp, {cwd: dir, stdio: 'inherit'});
    }
}

function published(pkg, version) {
    try {
        // Prints nothing for a version that does not exist, and fails for a package that does not exist
        return execSync('npm view ' + pkg + '@' + version + ' version', {stdio: ['ignore', 'pipe', 'ignore']})
            .toString().trim() === version;
    } catch (e) {
        return false;
    }
}
