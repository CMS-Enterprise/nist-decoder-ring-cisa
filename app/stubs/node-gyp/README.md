# node-gyp, never built

Yarn adds `node-gyp` as a dependency of any package that ships a `binding.gyp` file. Here that is `cpu-features` and `nan`, optional dependencies of `ssh2` under testcontainers, and `fsevents`. None of them is built: `.yarnrc.yml` sets `enableScripts: false`, and `package.json` marks `cpu-features` and `ssh2` as not built.

`resolutions` in `package.json` points `node-gyp` at this folder through the `link:` protocol, which takes a folder with no `package.json` and so no dependencies. The lockfile then carries no `node-gyp` and nothing it depends on, `tar` among them, whose advisories otherwise reach this repository through a tool it never runs.

A dependency that has to compile native code would need its install script allowed in `dependenciesMeta`, and its build would fail here with no `node-gyp` to run. Remove this folder and the resolution in that case, rather than adding a copy of `node-gyp` beside them.
