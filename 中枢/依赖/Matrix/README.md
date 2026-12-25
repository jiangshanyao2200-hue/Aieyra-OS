# Matrix 专用工作环境

公开源码不含以下两份离线镜像。日常打开不导入、不启动，已有 Linux x64 Docker 可以直接用。组件采用 Debian 13 的 amd64 根文件系统和 Debian 仓库提供的 Docker。系统功能启用、重启和已有发行版配置由用户控制。

| 离线文件 | 字节 | SHA-256 |
| --- | ---: | --- |
| Debian-13-amd64.wsl | 89228801 | 5ec7dc68216e75d1d4d4761474e99d8461a98d316537110314b137122a879e0f |
| docker-debian13-amd64.tar | 67164160 | a6a3eb67a283624a5d4afcc67a1912b4fc8b2b03af06e2bbde677d00631c15cf |

[Microsoft 发行版索引](https://raw.githubusercontent.com/microsoft/WSL/master/distributions/DistributionInfo.json)登记的 [Debian WSL 1.26.0.0](https://salsa.debian.org/debian/WSL/-/jobs/9606244/artifacts/raw/Debian_WSL_AMD64_v1.26.0.0.wsl) 已与下载摘要核对。依赖 tar 是该发行版通过已签名软件仓库下载 docker.io 与 docker-cli 和所需依赖后封装的十个原始 deb。安装使用 dpkg 和本地文件。软件包中的版权与许可说明位于各自 /usr/share/doc/软件包名/copyright，可查 [Debian 源码归档](https://sources.debian.org/) 和 [docker.io](https://packages.debian.org/trixie/docker.io)。新版须重新核查来源、摘要和再分发材料，重测全新与已有引擎。不能把本机 Docker Desktop、私有镜像或配置复制到此处。

首次安装参考 [WSL 自定义发行版](https://learn.microsoft.com/en-us/windows/wsl/use-custom-distro)。如系统未开启虚拟化或 WSL 2，先用原生终端。专用发行版随当前资料目录注册，迁移前先回收项目、备份输入成果和工具库，在原机移除专用发行版，到目标机重新导入。复制索引无法迁移引擎。
