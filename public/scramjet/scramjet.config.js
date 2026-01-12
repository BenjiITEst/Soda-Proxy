self.__scramjet$config = {
    prefix: '/service/',
    bare: '/bare/',
    encodeUrl: self.__scramjet$codecs.plain.encode,
    decodeUrl: self.__scramjet$codecs.plain.decode,
    bundle: '/scramjet/scramjet.bundle.js',
    worker: '/scramjet/scramjet.worker.js',
    client: '/scramjet/scramjet.client.js',
    codecs: '/scramjet/scramjet.codecs.js',
    config: '/scramjet/scramjet.config.js',
};
