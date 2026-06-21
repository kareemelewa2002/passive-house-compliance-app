import os
import matplotlib.pyplot as plt
import numpy as np

os.makedirs("thesis_images", exist_ok=True)

# FIGURE 1: Winter Temperature Gradient & Saturation Pressure
nodes = np.array([0, 1, 2, 3, 4, 5, 6, 7])
node_labels = ['Indoor Air', 'Int. Surface', 'Gypsum', 'Concrete', 'Insulation', 'OSB', 'Ext. Plaster', 'Outdoor Air']
temperatures = np.array([20.00, 19.48, 19.10, 18.76, -4.22, -4.78, -4.83, -5.00])
saturation_pressure = np.array([2338.2, 2262.5, 2210.0, 2162.7, 428.1, 410.1, 408.2, 402.9])

fig, ax1 = plt.subplots(figsize=(10, 6))
color = '#d63031'
ax1.set_xlabel('Discrete Envelope Node Interfaces', fontweight='bold', labelpad=12)
ax1.set_ylabel('Temperature (°C)', color=color, fontweight='bold')
line1 = ax1.plot(nodes, temperatures, marker='o', color=color, linewidth=2.5, label='Temperature Profile')
ax1.tick_params(axis='y', labelcolor=color)
ax1.set_xticks(nodes)
ax1.set_xticklabels(node_labels, rotation=30, ha='right')
ax1.grid(True, linestyle=':', alpha=0.6)
ax2 = ax1.twinx()
color = '#0984e3'
ax2.set_ylabel('Saturation Vapor Pressure (Pa)', color=color, fontweight='bold')
line2 = ax2.plot(nodes, saturation_pressure, marker='s', linestyle='--', color=color, linewidth=2, label='Saturation Pressure (e_s)')
ax2.tick_params(axis='y', labelcolor=color)
lines = line1 + line2
labels = [l.get_label() for l in lines]
ax1.legend(lines, labels, loc='upper right')
plt.title('Scenario A: Signed Winter Steady-State Hygrothermal Profile', fontweight='bold', fontsize=14, pad=15)
plt.tight_layout()
plt.savefig("thesis_images/winter_temperature_gradient.png", dpi=300)
plt.close()

# FIGURE 2: Parameter Sensitivity Study
concrete_thickness = np.array([0.00, 0.05, 0.10, 0.15, 0.20, 0.20, 0.20, 0.20, 0.20])
thermal_lag_hours = np.array([0.16, 0.61, 2.30, 5.09, 8.97, 8.97, 8.97, 8.97, 8.97])
runs = np.array([1, 2, 3, 4, 5, 6, 7, 8, 9])
labels = ['R1: 0cm Core\n10cm Ins', 'R2: 5cm Core\n10cm Ins', 'R3: 10cm Core\n10cm Ins', 
          'R4: 15cm Core\n10cm Ins', 'R5: 20cm Core\n10cm Ins', 'R6: 20cm Core\n15cm Ins', 
          'R7: 20cm Core\n20cm Ins', 'R8: 20cm Core\n25cm Ins', 'R9: 20cm Core\n30cm Ins']
plt.figure(figsize=(11, 6))
plt.plot(runs, thermal_lag_hours, marker='o', color='#2d3436', linewidth=3, markersize=8, markerfacecolor='#00b894')
plt.axvline(x=5, color='#e17055', linestyle=':', linewidth=2)
plt.text(5.2, 4, 'Insulation Pivot Threshold\n(Lag Stabilizes at 8.97h)', color='#e17055', fontweight='bold', fontsize=10)
plt.xlabel('Parametric Evaluation Iterations', fontweight='bold', labelpad=12)
plt.ylabel('Calculated Thermal Lag (Hours)', fontweight='bold')
plt.title('Scenario B: Summer Dynamic Parameter Sensitivity Curve', fontweight='bold', fontsize=14, pad=15)
plt.xticks(runs, labels, fontsize=9)
plt.grid(True, linestyle='--', alpha=0.5)
plt.tight_layout()
plt.savefig("thesis_images/parameter_sensitivity_study.png", dpi=300)
plt.close()
print("Success! Real charts saved inside the 'thesis_images' folder.")
