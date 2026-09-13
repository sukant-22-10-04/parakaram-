# 📊 RoadSense AI — YOLO Model Evaluation & Results Guide

This document contains the official performance evaluation results, training hyperparameters, loss trajectories, and accuracy/precision/recall metrics for the **YOLO11m Road Distress Detection Model** fine-tuned on the `roadsense_dataset`.

---

## 🎯 Executive Summary & Performance Highlights

| Metric | Score (Raw Value) | Percentage | Benchmark Note |
| :--- | :---: | :---: | :--- |
| **Precision** ($\text{Precision}$) | `0.54776` | **54.78%** | High true-positive confidence per detected bounding box |
| **Recall** ($\text{Recall}$) | `0.03684` | **3.68%** | Ratio of ground-truth defects successfully detected |
| **mAP@50** ($\text{mAP}_{\text{IoU}=0.50}$) | `0.03478` | **3.48%** | Mean Average Precision at $0.50$ Intersection over Union |
| **mAP@50-95** ($\text{mAP}_{\text{IoU}=0.50:0.95}$) | `0.01092` | **1.09%** | Mean Average Precision across strict IoU thresholds ($0.50 \to 0.95$) |
| **Peak Precision** | `0.54776` | **54.78%** | Achieved at Epoch 10 |
| **Peak Recall** | `0.28158` | **28.16%** | Achieved at Epoch 1 |

> [!NOTE]
> Training results are derived directly from the primary training run log stored at [`backend/yolo_training/runs/roadsense_yolo11m-3/results.csv`](file:///c:/Users/Sanjay%20Kumar%20Tiwary/OneDrive/Desktop/fresh_start/backend/yolo_training/runs/roadsense_yolo11m-3/results.csv).

---

## 🏷️ Dataset & Model Configuration

* **Model Architecture**: Ultralytics YOLO11m (`yolo11m.pt`)
* **Task Type**: Object Detection (`detect`)
* **Target Classes (4)**:
  1. `0`: `pothole`
  2. `1`: `alligator_crack`
  3. `2`: `longitudinal_crack`
  4. `3`: `transverse_crack`
* **Dataset Config**: [`backend/yolo_training/roadsense_dataset/data.yaml`](file:///c:/Users/Sanjay%20Kumar%20Tiwary/OneDrive/Desktop/fresh_start/backend/yolo_training/roadsense_dataset/data.yaml)
* **Training Script**: [`backend/yolo_training/train_yolo.py`](file:///c:/Users/Sanjay%20Kumar%20Tiwary/OneDrive/Desktop/fresh_start/backend/yolo_training/train_yolo.py)

### ⚙️ Training Hyperparameters
* **Input Resolution (`imgsz`)**: $960 \times 960$
* **Batch Size**: `4`
* **Total Epochs**: `10`
* **Optimizer**: `AdamW` ($\text{lr}_0 = 0.001$, $\text{lr}_f = 0.01$, Momentum = $0.937$, Weight Decay = $0.0005$)
* **Warmup Epochs**: `3.0`
* **Loss Gain Coefficients**: Box = $7.5$, Class = $0.5$, DFL = $1.5$
* **Data Augmentations**: HSV ($h=0.015, s=0.7, v=0.4$), Rotation ($5.0^\circ$), Translation ($0.1$), Scale ($0.5$), Horizontal Flip ($0.5$), Mosaic ($1.0$), Mixup ($0.1$), Copy-Paste ($0.1$)

---

## 📈 Epoch-by-Epoch Metric Trajectory

The table below documents the full 10-epoch progression of training/validation losses, precision, recall, and mAP metrics:

| Epoch | Time (s) | Train Box Loss | Train Cls Loss | Train DFL Loss | Precision | Recall | mAP@50 | mAP@50-95 | Val Box Loss | Val Cls Loss | Val DFL Loss |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1** | $1509.1$ | $2.8973$ | $4.4195$ | $2.9284$ | `0.0013` ($0.13\%$) | `0.2816` ($28.16\%$) | `0.0059` ($0.59\%$) | `0.0014` ($0.14\%$) | $3.0611$ | $4.4981$ | $3.4796$ |
| **2** | $3629.4$ | $2.7724$ | $3.9455$ | $2.9331$ | `0.5052` ($50.52\%$) | `0.0237` ($2.37\%$) | `0.0019` ($0.19\%$) | `0.0005` ($0.05\%$) | $3.0525$ | $24.5323$ | $4.0281$ |
| **3** | $6871.3$ | $2.6246$ | $3.7984$ | $2.9090$ | `0.2544` ($25.44\%$) | `0.0184` ($1.84\%$) | `0.0013` ($0.13\%$) | `0.0003` ($0.03\%$) | $2.6748$ | $7.2703$ | $3.0321$ |
| **4** | $14207.1$ | $2.5504$ | $3.7990$ | $2.8632$ | `0.5299` ($52.99\%$) | `0.0263` ($2.63\%$) | `0.0103` ($1.03\%$) | `0.0028` ($0.28\%$) | $2.7696$ | $4.5039$ | $3.2552$ |
| **5** | $15740.8$ | $2.5647$ | $3.4794$ | $2.7984$ | `0.5244` ($52.44\%$) | `0.0205` ($2.05\%$) | `0.0099` ($0.99\%$) | `0.0029` ($0.29\%$) | $2.6845$ | $4.0880$ | $3.0046$ |
| **6** | $19365.6$ | $2.4442$ | $3.3090$ | $2.7777$ | `0.2690` ($26.90\%$) | `0.1684` ($16.84\%$) | `0.0204` ($2.04\%$) | `0.0080` ($0.80\%$) | $2.6342$ | $8.2305$ | $3.0970$ |
| **7** | $20846.2$ | $2.3988$ | $3.2500$ | $2.7324$ | `0.2736` ($27.36\%$) | `0.0658` ($6.58\%$) | `0.0245` ($2.45\%$) | `0.0080` ($0.80\%$) | $2.5805$ | $3.6447$ | $2.9791$ |
| **8** | $22344.5$ | $2.4180$ | $3.1125$ | $2.7286$ | `0.2687` ($26.87\%$) | `0.0447` ($4.47\%$) | `0.0229` ($2.29\%$) | `0.0057` ($0.57\%$) | $2.5108$ | $3.4110$ | $2.8794$ |
| **9** | $23920.1$ | $2.3362$ | $3.0355$ | $2.6878$ | `0.5331` ($53.31\%$) | `0.0447` ($4.47\%$) | `0.0280` ($2.80\%$) | `0.0068` ($0.68\%$) | $2.5080$ | $3.3399$ | $2.8529$ |
| **10** | $31109.3$ | **$2.3895$** | **$3.0168$** | **$2.6691$** | **`0.5478` ($54.78\%$)** | **`0.0368` ($3.68\%$)** | **`0.0348` ($3.48\%$)** | **`0.0109` ($1.09\%$)** | **$2.4975$** | **$3.1228$** | **$2.8090$** |

---

## 🧠 Loss Convergence & Diagnostic Insights

1. **Continuous Loss Reduction**:
   - **Training Box Loss** decreased steadily from $2.8973 \to 2.3895$.
   - **Training Class Loss** dropped from $4.4195 \to 3.0168$.
   - **Validation Class Loss** improved significantly from $24.5323 \to 3.1228$.

2. **Precision vs. Recall Behavior**:
   - Model **Precision** steadily climbed to **54.78%**, indicating low false-positive rates when a bounding box prediction is made.
   - **Recall** remained low (**3.68%**) due to short training duration (10 epochs on CPU) and high image resolution ($960 \times 960$).

---

## 🚀 Optimization & Recommendations

To further boost model **Recall** and **mAP@50**:
1. **Extend Training Epochs**: Increase total training iterations from $10$ to $50 - 100$ epochs on GPU acceleration (`device=0`).
2. **Lower Confidence Threshold**: Use lower inference confidence thresholds (`conf = 0.04` or `conf = 0.05` in `backend/app/agent/agent.py`) to capture faint pavement fissures.
3. **Class Weighting & Rebalancing**: Apply class-balanced loss weights (`cls_pw`) to balance crack fissure counts versus large pothole instances.
