#!/bin/bash
# Baixa o PostgREST v16.6 (release oficial, MIT) para pasta LOCAL do WSL e confere o SHA-256 publicado no GitHub. Sem instalação global.
set -e
V=v16.6; SHA=335ea29f00145705fb569b1268b9c8e53d062f8f6f9188192e92ea3781d2dca1
D=$HOME/pg-isolado-fase0/bin; mkdir -p $D; cd $D
[ -x postgrest ] && ./postgrest --version && exit 0
curl -fsSL -o pgrst.tar.xz https://github.com/PostgREST/postgrest/releases/download/$V/postgrest-$V-linux-static-x86-64.tar.xz
echo "$SHA  pgrst.tar.xz" | sha256sum -c -
tar -xJf pgrst.tar.xz && rm pgrst.tar.xz && chmod 700 postgrest
./postgrest --version
