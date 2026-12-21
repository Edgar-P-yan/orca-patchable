import { _electron as electron } from 'playwright'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { createElectronHomeIsolation } from '../../tests/e2e/desktop/electron-fixtures/electron-home-isolation'
import { getE2ECompletedOnboardingProfile } from '../../tests/e2e/desktop/electron-fixtures/e2e-completed-onboarding-profile'

async function smoke() {
  const [launcher, channel, mode] = process.argv.slice(2)
  const root = realpathSync(mkdtempSync('/private/tmp/patchable-'))
  const { env, isolatedHome } = createElectronHomeIsolation({
    userDataDir: root,
    inheritedEnv: { PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LANG: 'en_US.UTF-8' },
    launchEnv: {},
    extraEnv: {}
  })
  const seed = getE2ECompletedOnboardingProfile()
  seed.settings.telemetry.optedIn = false
  writeFileSync(join(root, 'orca-data.json'), JSON.stringify(seed))
  const app = await electron.launch({
    executablePath: launcher,
    args: ['--password-store=basic', '--use-mock-keychain', '-ApplePersistenceIgnoreState', 'YES'],
    env: {
      ...env,
      ORCA_BACKGROUND_LAUNCH: '1',
      ORCA_E2E_HEADLESS: '1',
      ...(mode === 'candidate' ? { ORCA_PATCHABLE_PROBE: process.cwd() } : {})
    }
  })
  try {
    const identity = await app.evaluate(({ app }) => ({
      data: app.getPath('userData'),
      home: app.getPath('home'),
      build: app.getAppPath(),
      title: process.env.ORCA_DEV_DOCK_TITLE
    }))
    assert.equal(identity.data, root)
    assert.equal(identity.home, isolatedHome)
    assert.equal(realpathSync(identity.build), process.cwd())
    assert.equal(identity.title, channel)
    const page = await app.firstWindow()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width: 1400, height: 940 })
    page.setDefaultTimeout(20000)
    const add = page.locator('[data-sidebar-header-actions] [aria-label="Add project"]')
    await add.click()
    await page.getByText('Clone from URL…', { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await page.screenshot({ path: join(root, 'smoke.png') })
    assert.deepEqual(errors, [])
    console.log('Passed', identity.title, identity.build, join(root, 'smoke.png'))
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => undefined)
  }
}

void smoke().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
