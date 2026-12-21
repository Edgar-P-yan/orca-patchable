// The compiler supplies the installation paths and channel identity.
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

int main(int argc, char **argv) {
  char root[PATH_MAX], electron[PATH_MAX];
  const char *target = CHANNEL_PATH;
  const char *profile = PROFILE_PATH;
  if (getenv("ORCA_E2E_USER_DATA_DIR")) {
    profile = getenv("ORCA_E2E_USER_DATA_DIR");
    if (getenv("ORCA_PATCHABLE_PROBE")) target = getenv("ORCA_PATCHABLE_PROBE");
  }
  // Pin lazy imports, helpers and subprocesses to this launch even after promotion.
  if (!realpath(target, root) || chdir(root)) {
    perror(APP_TITLE " build missing");
    return 1;
  }
  if (snprintf(electron, sizeof electron, "%s/" APP_TITLE ".app/Contents/MacOS/Electron", root)
      >= sizeof electron) return 1;
  unsetenv("ELECTRON_RUN_AS_NODE");
  unsetenv("ELECTRON_RENDERER_URL");
  unsetenv("ORCA_CLI_COMMAND");
  unsetenv("ORCA_PROFILE_ID");
  unsetenv("ORCA_BYPASS_SINGLE_INSTANCE_LOCK");
  setenv("ORCA_USER_DATA_PATH", profile, 1);
  setenv("ORCA_DEV_USER_DATA_PATH", profile, 1);
  setenv("ORCA_DEV_REPO_ROOT", root, 1);
  setenv("ORCA_DEV_INSTANCE_KEY", CHANNEL_PATH, 1);
  setenv("ORCA_DEV_INSTANCE_LABEL", APP_TITLE, 1);
  setenv("ORCA_DEV_DOCK_TITLE", APP_TITLE, 1);
  setenv("ORCA_DEV_MACOS_BUNDLE_ID", BUNDLE_ID, 1);
  setenv("ORCA_PATCHABLE_SOURCE", SOURCE_PATH, 1);
  setenv("PATH", BIN_PATH, 1);
  char **args = calloc(argc + 2, sizeof(char *));
  if (!args) return 1;
  args[0] = electron;
  args[1] = root;
  for (int i = 1; i < argc; ++i) args[i + 1] = argv[i];
  execv(electron, args);
  perror(APP_TITLE);
  return 1;
}
