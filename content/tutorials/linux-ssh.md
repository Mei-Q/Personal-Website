---
title: "Linux 服务器 SSH 远程连接教程"
description: "从安装 OpenSSH、创建普通用户到配置密钥登录和排查连接故障，附原版与标注版 PDF。"
date: "2026-11-30"
tags: ["Linux", "SSH", "OpenSSH", "Ubuntu", "远程连接"]
categories: ["工具教程"]
language: "zh"
draft: false
cover: "/images/tutorial-stack.svg"
attachments:
  - label: "标注版 · PDF"
    href: "/files/tutorials/attachments/linux-ssh/Linux SSH远程连接教程（标注版）.pdf"
    version: "标注版"
    size: "530.8 KB"
  - label: "原版 · PDF"
    href: "/files/tutorials/attachments/linux-ssh/SSH远程连接教程.pdf"
    version: "原版"
    size: "141.6 KB"
---

> 通用版｜Ubuntu / Debian 适用，RHEL 系见附录A｜按实际操作顺序编排

全文用尖括号表示需要替换的内容：`<用户名>` 是服务器上的登录账号（示例 zhangsan），`<服务器IP>` 是服务器地址（示例 192.168.1.100），`<端口>` 是 SSH 端口（默认 22），`<私钥路径>` 是本地私钥文件的完整路径。使用时把尖括号连同内容一起换成自己的值。

按顺序执行即可。只用密码登录时，做到第7节结束；要改用密钥登录，继续第8至10节；第11节在确认密钥能正常登录之后再执行。

每一步在标题下方都标注了操作位置：第1节属于开始前的确认，本地与服务器都会用到；第2至6节、第9节、第11节在服务器上执行；第7、8、10节在本地电脑上执行；第12节排查时两侧都可能用到。

代码块中以 `#` 开头的行是注释，单独成行、不会被执行，可以连同注释一起复制。

---

## 1 动手前的确认

### 1.1 确认服务器地址

**操作位置：服务器（远程 Linux 主机）**

在服务器上执行下面两条命令，确认它的地址。云服务器的公网 IP 以控制台显示为准，不要用内网地址去连公网。

```bash
# 列出本机所有 IPv4 地址，取其中可供外部访问的一个
hostname -I

# 查看网卡与地址的完整信息，确认地址绑定在哪块网卡
ip addr show
```

> 说明：云服务器还需要在控制台的“安全组”或“防火墙”中放行入方向的 SSH 端口，否则本地配置再正确也连不上。

### 1.2 确认本地已安装 SSH 客户端

**操作位置：本地电脑（你自己的电脑）**

```bash
# 查看本地 OpenSSH 客户端版本；Windows 10/11 默认已自带
ssh -V
```

> 说明：提示“不是内部或外部命令”时，打开“设置 → 应用 → 可选功能 → 添加可选功能”，安装 OpenSSH 客户端后重新打开终端。

### 1.3 留好退路

**操作位置：本地电脑与服务器**

后面要改的是远程服务器的登录方式，配置写错会导致再也连不上。动手前确认两件事：当前已登录的会话不要关闭，改完先用新终端测试；云服务器还能通过控制台的 VNC 或远程登录进入系统，必要时可以改回配置。

---

## 2 安装 OpenSSH 服务端

**操作位置：服务器（远程 Linux 主机）**

```bash
# 刷新软件包索引，保证安装的是仓库中的最新版本
sudo apt update

# 安装 SSH 服务端；-y 表示自动确认，不再逐项询问
sudo apt install -y openssh-server
```

> 说明：安装完成后服务会自动启动并设为开机自启，不需要手工执行 enable。

```bash
# 确认 22 端口已处于 LISTEN；进程名为 sshd 或 systemd 都属正常
sudo ss -tlnp | grep ':22'

# 查看服务状态；--no-pager 表示不进入分页视图，避免停在 (END)
systemctl status ssh --no-pager
```

> 说明：Ubuntu 22.10 及以后默认使用 socket 激活，状态里可能显示“Triggered by ssh.socket”而不是常驻进程，这不影响使用。

---

## 3 创建登录用的普通用户

**操作位置：服务器（远程 Linux 主机）**

不要直接用 root 登录。root 拥有系统全部权限，密码或密钥一旦泄露，攻击者可以直接接管整台服务器。应创建一个只有普通权限的账号用于登录，需要管理操作时再通过 sudo 临时提权。

```bash
# 创建普通用户，同时自动创建家目录 /home/<用户名>
sudo adduser <用户名>
```

> 说明：随后按提示输入两次密码（建议不少于 12 位，含大小写字母、数字和符号），全名、房间号等可直接回车跳过，最后输入 Y 确认。

```bash
# 确认用户已创建，输出中应包含 uid、gid 与所属组
id <用户名>

# 可选：加入 sudo 组使其能够提权；不需要管理权限时跳过
sudo usermod -aG sudo <用户名>
```

> 说明：提权组在 Ubuntu、Debian 中名为 sudo，在 RHEL 系中是 wheel，附录A 有对照。

---

## 4 写入 SSH 认证配置

**操作位置：服务器（远程 Linux 主机）**

主配置文件 `/etc/ssh/sshd_config` 的顶部有一行 `Include /etc/ssh/sshd_config.d/*.conf`。sshd 对多数配置项采用“先读到的值优先”，因此放在 `.d` 目录里的文件会覆盖主配置中的默认值。把自定义项写成以 00 开头的独立文件，既不改动系统原文件，也便于日后整份删除回滚。

```bash
# 确认主配置已包含分片目录；无输出说明该系统不支持分片配置，需直接编辑主配置文件
grep -n 'Include' /etc/ssh/sshd_config

# 确保分片目录存在；已存在时不会报错
sudo mkdir -p /etc/ssh/sshd_config.d

# 新建并编辑自定义配置文件；文件名可自行更改，00 前缀保证排在最前
sudo nano /etc/ssh/sshd_config.d/00-ssh-demo.conf
```

在该文件中写入以下内容，注释单独成行：

```ini
# 是否允许使用密码登录；密钥验证通过后可改为 no
PasswordAuthentication yes

# 是否允许使用公钥（密钥）认证；密钥登录依赖此项为 yes
PubkeyAuthentication yes

# 是否允许 root 账号直接登录；no 表示只能先登录普通用户，再 sudo 提权
PermitRootLogin no
```

> 说明：sshd_config 只支持整行注释，注释必须单独占一行，写在配置值后面会被当作多余参数并导致报错。nano 的保存方式：Ctrl+O 后回车确认写入，再 Ctrl+X 退出。

三个参数分别控制三件事：PasswordAuthentication 决定密码登录是否可用，设为 no 后只剩密钥登录；PubkeyAuthentication 决定密钥登录是否可用，用密钥就必须保持 yes；PermitRootLogin 决定 root 能否作为登录账号，设为 no 只是切断直接以 root 远程登录这条通道，登录后用 sudo 提权不受影响。

---

## 5 校验配置并重启服务

**操作位置：服务器（远程 Linux 主机）**

修改 SSH 配置最怕写错后服务起不来。下面两步顺序不能颠倒：先只做语法检查，确认无误再重启。

```bash
# 只检查配置文件语法；没有任何输出即表示正确，有输出会指出文件与行号
sudo sshd -t

# 打印最终生效值，确认自定义配置已覆盖默认值
sudo sshd -T | grep -Ei 'passwordauthentication|pubkeyauthentication|permitrootlogin'
```

> 说明：预期得到三行：`passwordauthentication yes`、`pubkeyauthentication yes`、`permitrootlogin no`。若与预期不符，先检查 Include 是否存在、文件名前缀是否排在更前面。

```bash
# 重启 SSH 服务使新配置生效；Ubuntu、Debian 的服务名是 ssh
sudo systemctl restart ssh

# 再次确认服务状态，期望 active (running)
systemctl status ssh --no-pager
```

> 说明：`sshd -t` 报错时不要重启，先按提示的行号改回。如果改完后连接异常但服务看起来正常，可能是 socket 激活：执行 `sudo systemctl daemon-reload` 后再执行 `sudo systemctl restart ssh.socket`。

---

## 6 放行防火墙端口

**操作位置：服务器（远程 Linux 主机）**

```bash
# 查看防火墙状态；inactive 表示未启用，本节可跳过
sudo ufw status

# 放行 SSH 端口；实际端口不是 22 时替换成 <端口>
sudo ufw allow 22/tcp

# 复核规则，输出中应出现 22/tcp ALLOW
sudo ufw status
```

> 说明：云服务器还有一层安全组，需要在控制台放行入方向的同一端口。防火墙与安全组缺一，表现都是连接超时。

---

## 7 用密码登录服务器

**操作位置：本地电脑（你自己的电脑）**

以下操作在本地电脑执行。Windows 使用 PowerShell，macOS 与 Linux 使用终端。

### 7.1 本地命令行

```bash
# 以指定端口登录服务器；端口为 22 时可省略 -p，直接写 ssh <用户名>@<服务器IP>
ssh -p <端口> <用户名>@<服务器IP>

# 示例：以 22 端口、账号 zhangsan 登录 192.168.1.100
ssh -p 22 zhangsan@192.168.1.100
```

第一次连接会提示无法确认主机真实性，并给出 ED25519 指纹。不要直接输入 yes，先在服务器上核对：

```bash
# 在服务器执行：输出主机公钥指纹
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

> 说明：把输出的 SHA256 后面一串字符与本地提示中的指纹逐位比对，一致才输入 yes；不一致说明可能连到了伪造服务器，或服务器被重装过。

```bash
# 登录成功后确认当前身份，应输出目标用户名
whoami

# 退出登录；也可按 Ctrl+D
exit
```

> 说明：`-p` 是小写的端口参数；scp 和 sftp 用大写 `-P`，写错会提示 unknown option。

### 7.2 图形化客户端

图形化工具是把上面的参数填进表单，四要素相同：主机地址、端口、用户名、认证方式。常用客户端对应的位置见表1。

**表1　图形化客户端的密码认证设置**

| 客户端 | 主机 / 地址 | 端口 | 密码认证设置 |
| --- | --- | --- | --- |
| MobaXterm | Session → SSH → Remote host | Port | 连接后在终端提示输入 |
| Xshell | 新建会话 → 主机 | 端口 | 用户身份验证 → 方法选 Password |
| FinalShell | 新建 SSH 连接 → 主机 | 端口 | 认证方法选“密码” |
| PuTTY | Session → Host Name 填 用户名@IP | Port | 无需额外设置，连接后输入 |

> 说明：首次连接同样会弹出主机指纹确认，核对方法同 7.1。

---

## 8 在本地生成密钥对

**操作位置：本地电脑（你自己的电脑）**

密钥认证使用一对相互匹配的文件：公钥放在服务器上，私钥留在本地。登录时服务器用公钥出一道只有对应私钥才能解的题，私钥本身从不出现在网络上。以下命令在本地执行。

```powershell
# 创建 .ssh 目录；-Force 表示已存在时不报错，Out-Null 用于隐藏回显
New-Item -ItemType Directory -Force "$env:USERPROFILE\.ssh" | Out-Null
```

```powershell
# -t 指定算法为 ed25519；-f 指定私钥文件名，同时生成同名 .pub 公钥；-C 是写在公钥末尾的备注，便于区分不同密钥
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\id_ed25519_ssh_demo" -C "ssh-demo"
```

```bash
# macOS/Linux：创建 .ssh 目录，-p 表示目录已存在时不报错
mkdir -p ~/.ssh
```

```bash
# macOS/Linux：参数含义同上，路径换成本地家目录
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_ssh_demo -C "ssh-demo"
```

> 说明：执行后先提示 `Enter passphrase`，输入私钥口令（建议设置），再提示 `Enter same passphrase again` 确认。口令遗忘无法找回，只能重新生成密钥。随后显示密钥指纹与随机艺术图，属正常输出。

生成后得到两个文件：`id_ed25519_ssh_demo` 是私钥，不能外传，也不要上传到服务器；`id_ed25519_ssh_demo.pub` 是公钥，可以公开。文件名带 `_ssh_demo` 是为了不与已有的 `id_ed25519` 冲突，一台电脑可以同时保存多把密钥。

```powershell
# 查看公钥内容；macOS/Linux 用 cat ~/.ssh/id_ed25519_ssh_demo.pub
Get-Content "$env:USERPROFILE\.ssh\id_ed25519_ssh_demo.pub"
```

> 说明：公钥只有一行，以 `ssh-ed25519` 开头，末尾是 `-C` 指定的备注。复制时整行从头到尾复制，不要带入换行或多余空格。

```powershell
# 仅 Windows 且连接报权限过宽时执行：关闭权限继承，只保留当前用户的读取权限
icacls "$env:USERPROFILE\.ssh\id_ed25519_ssh_demo" /inheritance:r /grant:r "$($env:USERNAME):(R)"
```

> 说明：OpenSSH 会检查私钥权限，报「Permissions for '...' are too open」时用这条命令收紧；由 ssh-keygen 正常生成的私钥一般不需要处理。

---

## 9 把公钥写入服务器

**操作位置：服务器（远程 Linux 主机）**

先以密码或控制台登录服务器，切换到目标用户。公钥必须写进“将来要登录的那个用户”自己的目录，写进 root 的目录对普通用户登录无效。

```bash
# 切换到目标用户；- 表示同时加载该用户的登录环境，PATH 与家目录变量都会切换
su - <用户名>

# 在目标用户家目录下创建 .ssh 目录；已存在时不报错
mkdir -p ~/.ssh

# 仅本人可读、写、进入；权限过宽时 sshd 会拒绝读取该目录
chmod 700 ~/.ssh
```

```bash
# 新建并编辑存放公钥的文件
nano ~/.ssh/authorized_keys
```

> 说明：把上一步复制的公钥整行粘贴进去，一行一把公钥；不要折行、不要加空格。保存退出：Ctrl+O 回车，Ctrl+X。

```bash
# 仅本人可读写，其他人不能读取
chmod 600 ~/.ssh/authorized_keys

# 逐项核对：家目录不应有组或其他用户的写权限，.ssh 应为 drwx------，authorized_keys 应为 -rw-------
ls -ld ~ ~/.ssh ~/.ssh/authorized_keys

# 去掉家目录对同组和其他用户的写权限；StrictModes 开启时家目录可写会导致密钥登录被拒
chmod go-w ~

# 仅启用 SELinux 的系统（RHEL/CentOS/Rocky）需要，恢复文件安全上下文
sudo restorecon -Rv /home/<用户名>/.ssh
```

> 说明：是否启用 SELinux 可用 `getenforce` 查看，返回 Enforcing 才需要执行 restorecon。macOS、Linux 客户端若已能密码登录，也可以用 `ssh-copy-id -i ~/.ssh/id_ed25519_ssh_demo.pub -p <端口> <用户名>@<服务器IP>` 一步完成复制与权限设置；Windows 没有该命令，按上面的手动方式操作。

---

## 10 用私钥登录服务器

**操作位置：本地电脑（你自己的电脑）**

### 10.1 本地命令行

```bash
# -i 指定本次认证使用的私钥；路径含空格或反斜杠时必须加英文引号
ssh -p <端口> -i "<私钥路径>" <用户名>@<服务器IP>

# 示例：使用指定私钥登录服务器
ssh -p 22 -i "C:\Users\zhangsan\.ssh\id_ed25519_ssh_demo" zhangsan@192.168.1.100
```

> 说明：首次连接仍会提示确认主机指纹，核对方法同 7.1；随后提示输入私钥口令，不是账号登录密码。

```bash
# 确认身份；密钥认证成功时，全程不会再要求输入登录密码
whoami
```

> 说明：如果仍然要求输入密码，说明服务器没有读到公钥，按第12节逐项检查权限与配置。

### 10.2 图形化客户端

**表2　图形化客户端的密钥认证设置**

| 客户端 | 设置位置 | 说明 |
| --- | --- | --- |
| MobaXterm | Advanced SSH settings → Use private key | 选择私钥文件，连接时输入私钥口令 |
| Xshell | 用户身份验证 → 方法选 Public Key → 用户密钥 → 浏览 | 先在“用户密钥”中导入私钥 |
| FinalShell | 认证方法选“密钥” → 选择私钥文件 | 填写私钥口令 |
| PuTTY | Connection → SSH → Auth → Private key file | 需先用 PuTTYgen 把 OpenSSH 私钥转成 .ppk |

> 说明：所有客户端都要选没有 `.pub` 后缀的私钥文件，选成公钥会提示无法加载密钥。

---

## 11 关闭密码认证（可选）

**操作位置：服务器（远程 Linux 主机）**

密钥登录验证成功后，可以关闭密码认证，把被暴力破解的可能性降到最低。操作前务必保留一个已经登录的密钥会话，并确认控制台可用。

```bash
# 把 PasswordAuthentication 改为 no，注释同步改为“已关闭密码登录”
sudo nano /etc/ssh/sshd_config.d/00-ssh-demo.conf

# 再次做语法检查，无输出才继续
sudo sshd -t

# 确认生效值为 passwordauthentication no
sudo sshd -T | grep -i passwordauthentication

# 重启服务使修改生效
sudo systemctl restart ssh
```

> 说明：另开一个终端用密钥登录，能登录即配置成功；再用错误密码尝试，应返回 Permission denied (publickey)，说明密码通道已关闭。如果不慎把自己锁在门外，用控制台把 no 改回 yes，重复校验与重启即可恢复。

---

## 12 登录失败时的排查

**操作位置：本地电脑与服务器（按表中说明）**

排查顺序固定为：先看网络能否到达端口，再看服务是否在运行，再看认证方式是否生效，最后看权限与日志。日志位置：Ubuntu、Debian 为 `/var/log/auth.log`，也可用 `sudo journalctl -u ssh -n 50 --no-pager`；RHEL 系为 `/var/log/secure`。

**表3　常见故障与处理办法**

| 序号 | 现象 | 可能原因 | 处理办法 |
| --- | --- | --- | --- |
| 1 | Connection refused | 服务未安装或未启动；端口写错；防火墙明确拒绝 | `systemctl status ssh --no-pager`；`sudo ss -tlnp` 核对端口；确认 `-p` 参数 |
| 2 | Connection timed out | 安全组或防火墙未放行；IP 不可达 | 控制台放行入方向端口；`sudo ufw status`；先在服务器本地测试 ssh 本机 |
| 3 | Permission denied (publickey) | 公钥没写进目标用户的 authorized_keys；权限过宽；家目录可写；SELinux 上下文错误；`-i` 指定的私钥不匹配 | 核对文件内容与 `.pub` 是否完全一致；`ls -ld` 与 `chmod`；`restorecon`；换正确私钥；查日志 |
| 4 | Permission denied (password) | 用户不存在或密码错误；PasswordAuthentication 为 no；配置被其他文件覆盖 | `id <用户名>`；`sudo sshd -T` 查生效值；确认 00 前缀文件排在前面 |
| 5 | WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED | 服务器重装或更换了主机密钥 | 核对指纹后执行 `ssh-keygen -R <服务器IP>` 删除旧记录 |
| 6 | Permissions for '...' are too open（Windows） | 私钥 ACL 继承了过宽权限 | 按第8节的 `icacls` 命令收紧权限 |
| 7 | 修改配置后所有连接被拒 | 语法错误导致 sshd 未启动 | 用控制台登录；`sudo sshd -t` 看报错行号；改回或删除 `00-ssh-demo.conf` 后重启 |
| 8 | Bad configuration option / extra arguments at end of line | 配置项拼写错误，或注释写在了配置值后面 | 注释单独成行；按 `sshd -t` 提示的行号修改 |
| 9 | 改端口后仍连旧端口（Ubuntu 24.04） | socket 激活未重载 | `sudo systemctl daemon-reload`；`sudo systemctl restart ssh.socket` |
| 10 | 密钥登录仍要求输入密码 | PubkeyAuthentication 为 no，或公钥第一行与 `.pub` 不一致 | `sudo sshd -T \| grep -i pubkey`；重新粘贴公钥整行 |

---

## 13 日常安全要求

- 日常登录使用普通用户，root 只用于必要的管理操作，PermitRootLogin 保持 no。
- 密钥登录验证通过后关闭密码认证；尚未关闭时，密码长度不少于 12 位并定期更换。
- 私钥只保存在本地，设置口令并备份到可信介质，不要提交到代码仓库，也不要通过聊天工具或公开网盘传输。
- 服务器上的 authorized_keys 只保留正在使用的公钥，人员或设备变更后及时删除对应行。
- 更换端口可以减少扫描噪音，但要同步修改防火墙、安全组与客户端配置，并确认控制台可用后再断开原会话。
- 定期检查登录记录：`sudo journalctl -u ssh -n 50 --no-pager` 或 `sudo tail -n 50 /var/log/auth.log`，发现异常 IP 及时封禁。
- 公网服务器可安装 fail2ban 限制连续失败登录的 IP，配置规则前先确认不会把自己的管理地址封掉。

---

## 附录A 不同发行版命令对照

正文以 Ubuntu、Debian 为准，表4给出 RHEL、CentOS、Rocky、Fedora 的对应写法。

**表4　Ubuntu/Debian 与 RHEL 系命令对照**

| 用途 | Ubuntu / Debian | RHEL / CentOS / Rocky / Fedora |
| --- | --- | --- |
| 安装服务端 | `sudo apt update`；`sudo apt install -y openssh-server` | `sudo dnf install -y openssh-server` |
| 服务名 | `ssh` | `sshd` |
| 重启服务 | `sudo systemctl restart ssh` | `sudo systemctl restart sshd` |
| 配置分片目录 | `/etc/ssh/sshd_config.d/`，主配置默认已 Include | 同样支持，但需确认主配置有 Include 行，否则直接编辑 `/etc/ssh/sshd_config` |
| 创建用户 | `sudo adduser <用户名>` | `sudo useradd -m -s /bin/bash <用户名>`，再 `sudo passwd <用户名>` |
| 提权组 | `sudo` | `wheel` |
| 防火墙 | `sudo ufw allow 22/tcp` | `sudo firewall-cmd --permanent --add-service=ssh`；`sudo firewall-cmd --reload` |
| SELinux | 默认未启用 | 写完公钥后执行 `sudo restorecon -Rv ~/.ssh` |
| 登录日志 | `/var/log/auth.log` | `/var/log/secure` |

---

## 附录B 原 Word 教程整理

> 本附录按原 Word 教程的章节与操作顺序整理，格式与正文一致，便于与原稿对照。原稿中的示例账号、地址已换成占位符，实际使用时替换为自己的环境。

### B.1 使用密码认证

#### B.1.1 使用 PowerShell

**服务端配置**

**操作位置：服务器（远程 Linux 主机）**

**步骤1　安装 OpenSSH Server**

```bash
# 安装 OpenSSH 服务端；-y 表示自动确认
sudo apt install openssh-server -y
```

安装时按提示输入当前用户的密码。

**步骤2　创建新用户**

```bash
# 单独创建一个普通用户，同时自动创建家目录
sudo adduser <用户名>
```

按提示依次输入新用户密码、再次确认密码；详细信息可直接全部回车保持默认；确认信息正确后输入 Y。

**步骤3　配置 SSH 的认证方式**

```bash
# 新建 SSH 服务端的配置文件，并用 Nano 打开
sudo nano /etc/ssh/sshd_config.d/00-ssh-demo.conf
```

在配置文件中添加三行配置：

```ini
# 是否允许密码认证
PasswordAuthentication yes

# 是否允许公钥认证
PubkeyAuthentication yes

# 禁止 root 直接登录
PermitRootLogin no
```

保存：按 Ctrl+X，再输入 Y。

```bash
# 重启 SSH 服务
sudo systemctl restart ssh.service

# 查询当前 SSH 服务端状态，看到 active (running) 即为正常
sudo systemctl status ssh.service
```

按 Q 退出。

**用户端操作**

**操作位置：本地电脑（你自己的电脑）**

```bash
# 连接命令；端口号和 IP 以真实配置为准
ssh -p <端口> <用户名>@<服务器IP>

# 原稿示例
ssh -p 22 zhangsan@192.168.1.100
```

确认服务器身份（正确则输入 yes），输入密码。登录成功后可执行 `whoami` 查询当前用户身份；按 Ctrl+D 退出连接。

#### B.1.2 使用软件

**用户端操作**

**操作位置：本地电脑（你自己的电脑）**

1. 新建会话。
2. 填写主机 `<用户名>@<服务器IP>`。
3. 端口号填 `<端口>`（默认 22）。
4. 点击连接并确认用户。
5. 输入密码。

### B.2 使用密钥认证（安全性更高）

#### B.2.1 使用 PowerShell

**用户端**

**操作位置：本地电脑（你自己的电脑）**

**步骤1　在用户目录下创建 .ssh 文件夹**

```powershell
# 在用户目录下创建 .ssh 文件夹；已存在时不报错
New-Item -ItemType Directory -Force "$env:USERPROFILE\.ssh" | Out-Null
```

**步骤2　生成一对密钥**

```powershell
# 生成 ed25519 密钥；-f 指定独立的私钥文件名，避免影响已有密钥；-C 为备注
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\id_ed25519_ssh_demo" -C "ssh-demo"
```

按提示设置一个保护私钥的口令。说明：`.pub` 文件为公钥。

**服务端**

**操作位置：服务器（远程 Linux 主机）**

```bash
# 切换到新用户
su <用户名>
```

说明：公钥要写到目标用户自己 `.ssh` 目录下的 `authorized_keys` 文件中。

```bash
# 在家目录创建一个 .ssh 文件夹
mkdir -p ~/.ssh

# 为该文件夹赋予 700 权限
chmod 700 ~/.ssh

# 在该文件夹创建 authorized_keys 文件，并用 Nano 打开
nano ~/.ssh/authorized_keys
```

将之前生成的公钥内容复制粘贴；按 Ctrl+X，输入 Y 保存。

```bash
# 为 authorized_keys 文件赋予 600 权限
chmod 600 ~/.ssh/authorized_keys
```

**用户端**

**操作位置：本地电脑（你自己的电脑）**

```bash
# 使用私钥连接；端口号和 IP 以真实配置为准
ssh -p <端口> -i "<私钥路径>" <用户名>@<服务器IP>

# 原稿示例
ssh -p 22 -i "C:\Users\zhangsan\.ssh\id_ed25519_ssh_demo" zhangsan@192.168.1.100
```

确认服务器指纹（正确则输入 yes）。登录成功后可输入 `whoami` 查询当前用户身份；按 Ctrl+D 退出连接。

#### B.2.2 使用软件

**用户端操作**

**操作位置：本地电脑（你自己的电脑）**

1. 新建会话。
2. 填写主机 `<用户名>@<服务器IP>`。
3. 端口号填 `<端口>`（默认 22）。
4. 点击连接并确认用户。
5. 选择使用公钥。
6. 身份文件处选择 `.ssh` 文件夹下的私钥。
7. 密码输入私钥口令。
