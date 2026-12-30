---
title: "Microsoft MPI v10.1.3 安装与 Abaqus 并行配置"
description: "在 Windows 上安装 MS-MPI，为 Abaqus 2025 配置启动路径，并用四核算例检查并行计算是否生效。"
date: "2026-12-01"
tags: ["Microsoft MPI", "Abaqus", "Windows", "并行计算"]
categories: ["工具教程"]
language: "zh"
draft: false
cover: "/images/tutorial-stack.svg"
---

## 一、Microsoft MPI v10.1.3 安装

1. 右键 `msmpisetup.exe` → 以管理员身份运行。
2. 向导一路 Next → 接受许可 → 保持默认路径 `C:\Program Files\Microsoft MPI` → Install → Finish。
3. 装完建议重启一次（不重启一般也能用，但重启最稳）。

装完验证，管理员 PowerShell 里执行：

```powershell
Test-Path 'C:\Program Files\Microsoft MPI\Bin\mpiexec.exe'
& 'C:\Program Files\Microsoft MPI\Bin\mpiexec.exe' -n 2 cmd /c hostname
```

第一条返回 True，第二条输出两行主机名，就说明 MPI 运行时正常。

> 注意：MS-MPI 实际目录是 **Bin**（大写 B），Abaqus 配置里写的是 **bin**（小写），Windows 路径不区分大小写，不影响。

## 二、Abaqus 配置

**默认路径安装的话，路径不用手写**。Abaqus 2025 的 `mpi_config.env` 会自动去这几个位置找 `mpiexec.exe`，其中就包括 `C:\Program Files\Microsoft MPI\bin\mpiexec.exe`；找到就自动填好 `mp_mpirun_path`。

你只需要在工作站的 `C:\SIMULIA\EstProducts\2025\win_b64\SMA\site\custom_v6.env` 末尾加一行：

```ini
mp_mode = MPI
```

保存后不用重装 Abaqus，重新开一个命令行窗口就生效。

只有一种情况需要手动指定路径：你把 MS-MPI 装到了非默认位置。那时才在 `custom_v6.env` 里补：

```ini
mp_mpirun_path[NATIVE] = 'D:/MSMPI/Bin/mpiexec.exe'
```

路径用正斜杠或双反斜杠都行。

## 三、验证 MPI 是否真的被 Abaqus 用上

在工作站找一个有 inp 的目录，跑：

```powershell
abq2025 job=test input=test.inp cpus=4 interactive
```

判断标准：

- 能正常 `COMPLETED`，不再报 `Unable to determine mp_mpirun_path` 或 `MPI launcher not found`。
- 任务管理器 → 详细信息里能看到**多个 `standard.exe`（或 `explicit.exe`）进程**，而不是一个进程挂很多线程 —— 这就是 MPI 模式的特征。
- 第一次运行时 Windows 防火墙可能弹窗询问 `mpiexec.exe`，选“允许访问”（专用网络）即可。
