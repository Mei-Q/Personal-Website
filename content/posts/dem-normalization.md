---
title: "走滑断层离散元模拟（DEM）归一化与等效缩放"
description: "推导长度、质量和时间的缩放系数，对照真实单位与晶格单位下的模型参数，记录 YADE 建模和 ParaView 出图的调整。"
date: "2026-06-12"
tags: ["本科毕业设计", "走滑断层", "离散元", "YADE", "归一化"]
categories: ["研究笔记"]
language: "zh"
draft: false
cover: "/images/paper-reading.svg"
series: "本科毕业设计 · 走滑断层离散元模拟"
order: 1
---

>更新时间：2026年6月12日
>文件归属：本科毕业设计过程文件

本 README 文件详细记录了本课题中 3D 走滑断层模型从“真实物理量纲”向“离散元晶格量纲 (Lattice Unit)”进行归一化等比例缩放的全过程。

---

## 1. 核心量纲缩放与参数推导过程

基于物理学量纲齐次定理与对应状态原理，我们需要确定三个基础物理量的转换系数：长度($L$)、质量($M$)、时间($T$)。
假设真实物理系统为 PC1，归一化系统为 PC2。

### 1.1 基础转换系数
* **长度转换系数 $\alpha_L$**
    真实颗粒最大直径 $d_1 = 2.0$ m，归一化模型定义最大直径 $d_2 = 1.0$ RL。
    $\alpha_L = d_2 / d_1 = 0.5$
* **质量转换系数 $\alpha_M$**
    真实最大颗粒（3D球体，密度 4800 kg/m³）质量 $m_1 = \rho \cdot \frac{4}{3}\pi R_{max}^3 = 4800 \times \frac{4}{3}\pi (1.0)^3 = 6400\pi$ kg。
    归一化模型定义最大颗粒质量 $m_2 = 1.0$ RM。
    $\alpha_M = m_2 / m_1 = \frac{1}{6400\pi} \approx 4.9736 \times 10^{-5}$
* **时间转换系数 $\alpha_T$**
    真实重力加速度 $g_1 = 10.0$ m/s²，归一化重力加速度定义为 $g_2 = 1.0$ RL/RT²。
    根据公式 $\alpha_T = \sqrt{\alpha_L \cdot (g_1 / g_2)}$，得：
    $\alpha_T = \sqrt{0.5 \times 10.0} = \sqrt{5} \approx 2.2361$

### 1.2 次级物理量转换系数
根据基础系数，推导出所有力学参数的转换乘数：
* **密度换算系数 $\alpha_\rho$ ($M\cdot L^{-3}$)**: $\alpha_\rho = \alpha_M / \alpha_L^3 = \frac{1}{800\pi}$
* **应力/模量/粘聚力换算系数 $\alpha_P$ ($M\cdot L^{-1}\cdot T^{-2}$)**: $\alpha_P = \alpha_M \cdot \alpha_L^{-1} \cdot \alpha_T^{-2} = \frac{1}{16000\pi} \approx 1.9894 \times 10^{-5}$
* **速度换算系数 $\alpha_V$ ($L\cdot T^{-1}$)**: $\alpha_V = \alpha_L / \alpha_T = 0.5 / \sqrt{5} \approx 0.2236$
* **力换算系数 $\alpha_F$ ($M\cdot L\cdot T^{-2}$)**: $\alpha_F = \alpha_P \cdot \alpha_L^2 \approx 4.9735 \times 10^{-6}$

---

## 2. 宏微观参数对比表

| 参数类别 | 参数名称 | 原始模型 (PC1 真实单位) | 归一化模型 (PC2 晶格单位) | 缩放操作 / 乘数 |
| :--- | :--- | :--- | :--- | :--- |
| **宏观尺寸** | 剪切盒 (Y×X×Z) | 300 × 120 × 30 | **150 × 60 × 15** | $\times 0.5$ ($\alpha_L$) |
| **微观尺寸** | 颗粒半径 $R_{min} \sim R_{max}$ | 0.5 ~ 1.0 | **0.25 ~ 0.5** | $\times 0.5$ ($\alpha_L$) |
| **重力场** | `gravity` | 10.0 | **1.0** | 基准定义 |
| **材料密度** | `density` | 4800.0 | **1.91** | $\times \alpha_\rho$ |
| **加载速度** | `pushvel` | 0.01 | **0.002236** | $\times \alpha_V$ |
| **微观力学** | `young` | 1.0 GPa ($10^9$) | **19894.37** | $\times \alpha_P$ |
| | `normalCohesion` (基准)| 4.5 MPa ($4.5\times10^6$) | **89.52** | $\times \alpha_P$ |
| | `shearCohesion` (基准) | 5.0 MPa ($5.0\times10^6$) | **99.47** | $\times \alpha_P$ |
| **无量纲量** | 泊松比、摩擦系数等 | - | **保持不变** | 乘数为 1.0 |

---

## 3. 核心代码修改

若要在 YADE 运行归一化模型，必须确保以下代码文件中的“绝对物理数值”被正确修改。

### 3.1 `setmat.py` (材料赋参脚本)
* **材料参数修改**：所有 `CohFrictMat` 中的 `young`、`density`、`normalCohesion`、`shearCohesion` 必须替换为归一化后的数值（见上表）。
* **几何变量修改**：若使用了先存断裂控制变量（如 `prebroken_width = 4.0`），须同步缩小一半为 `2.0`。

### 3.2 `vtk2jpg...` 系列脚本 (Paraview 出图脚本)
* 所有涉及**绝对空间坐标**的参数必须全部 $\times 0.5$：
    * 切片和裁剪原点：`ClipType.Origin` / `SliceType.Origin`
    * 相机配置：`CameraPosition` / `CameraFocalPoint`
    * 相机视野：`CameraParallelScale`

---

## 4. 注意事项

**注意：本次验证不用归一化参数重跑 `gen.py` 来验证！**
进行参数正确性验证时，因为离散元建模具有随机性，用新种子生成的颗粒接触力链网络与原模型绝对不同，会导致前后模拟结果不一致，所以本次验证实验不重新生成颗粒样本，而是对原样本数据进行缩放处理。
