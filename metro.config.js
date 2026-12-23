// SVG importés comme composants (react-native-svg-transformer) : logo, carte du monde.
// `@joutio/client` lié par `file:` : ses dépendances pairs se résolvent depuis l'app, jamais depuis le
// `node_modules` de la lib (une seconde copie de React casse les hooks).
const fs = require('node:fs')
const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

const clientRoot = fs.realpathSync(path.join(__dirname, 'node_modules/@joutio/client'))
const clientPeers = Object.keys(require(path.join(clientRoot, 'package.json')).peerDependencies ?? {})
const isClientPeer = (moduleName) =>
  clientPeers.some((peer) => moduleName === peer || moduleName.startsWith(`${peer}/`))

config.transformer = {
  ...config.transformer,
  babelTransformerPath: require.resolve('react-native-svg-transformer/expo'),
}
config.resolver = {
  ...config.resolver,
  assetExts: config.resolver.assetExts.filter((ext) => ext !== 'svg'),
  sourceExts: [...config.resolver.sourceExts, 'svg'],
  resolveRequest: (context, moduleName, platform) => {
    const fromClient = context.originModulePath.startsWith(clientRoot + path.sep)
    if (fromClient && isClientPeer(moduleName)) {
      return context.resolveRequest(
        { ...context, originModulePath: path.join(__dirname, 'package.json') },
        moduleName,
        platform,
      )
    }
    return context.resolveRequest(context, moduleName, platform)
  },
}

module.exports = config
