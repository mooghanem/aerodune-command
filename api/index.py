from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import numpy as np

app = FastAPI(title="AeroDune Command API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

RHO_AIR, RHO_SAND, G, D_GRAIN = 1.225, 2650.0, 9.81, 0.00025
KAPPA, Z0, Z_REF, C_BAGNOLD, POROSITY = 0.4, 0.0005, 10.0, 1.8, 0.4
U_STAR_T = 0.1 * np.sqrt(((RHO_SAND - RHO_AIR) / RHO_AIR) * G * D_GRAIN)

class SimRequest(BaseModel):
    wind_speed_10m: float = 12.0
    days: int = 30
    windbreak_reduction: float = 0.25
    scenario: str = "base"

@app.post("/api/simulate")
def simulate(req: SimRequest):
    u_eff = req.wind_speed_10m * (1.0 - req.windbreak_reduction)
    u_star = (u_eff * KAPPA) / np.log(Z_REF / Z0)
    q_mass = C_BAGNOLD * (RHO_AIR / G) * (u_star ** 3) * (1.0 - (U_STAR_T / u_star) ** 2) if u_star > U_STAR_T else 0.0
    q_vol_day = (q_mass / (RHO_SAND * (1.0 - POROSITY))) * 86400.0
    total_vol = q_vol_day * req.days

    u_base = (req.wind_speed_10m * KAPPA) / np.log(Z_REF / Z0)
    q_base = C_BAGNOLD * (RHO_AIR / G) * (u_base ** 3) * max(0.0, 1.0 - (U_STAR_T / u_base) ** 2) if u_base > U_STAR_T else 0.0
    reduction_pct = (1.0 - (q_mass / q_base)) * 100.0 if q_base > 0 else 0.0

    x = np.linspace(0, 1000, 25)
    elev = 4.0 + 12.0 * np.exp(-((x - 320) / 140.0) ** 2)
    dq_dx = np.gradient(q_vol_day * (1.0 + 0.025 * elev), x[1] - x[0])
    new_elev = np.maximum(0.0, elev + (-dq_dx / (1.0 - POROSITY)) * req.days * 10.0)

    multipliers = {"conservative": 265.0, "base": 335.0, "optimistic": 410.0}
    net_val_b = (3.5 * 1e6 * multipliers.get(req.scenario, 335.0)) / 1e9

    return {
        "flux_m3_day": round(float(q_vol_day), 4),
        "total_vol": round(float(total_vol), 2),
        "reduction_pct": round(float(reduction_pct), 1),
        "net_value_b": round(float(net_val_b), 4),
        "x": x.tolist(),
        "initial_elev": np.round(elev, 2).tolist(),
        "final_elev": np.round(new_elev, 2).tolist(),
    }
