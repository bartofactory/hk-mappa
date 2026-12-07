import { visitWindow, minimumVisit } from "./visit-window.js";

const REJECTED_PENALTY = 1000;
const DIVIDE_CROSSING_COST = 25;
const VALUE_IN_MINUTES = 30;
const CROSSING_INSIDE_STOP_COST = 12;
const FOOD_TOO_CLOSE_MINUTES = 150;
const FOOD_TOO_CLOSE_COST = 45;
const MEAL_BONUS = 35;
const LUNCH = [690, 870];
const DINNER = [1080, 1290];
const RETURN_SLACK = 10;
const MAX_PREFERENCE_PENALTY = 150;

export function createPlanner(context) {
  const { travel, endpoints, openIntervals, visitMinutes, listedMinutes, value, maxStops, pace, stay, sideOf, preferredIntervals, isFood, isMeal } = context;

  function simulate(start, order, from, to, returnToStay) {
    let time = from;
    let previous = start;
    let penalty = 0;
    const stops = [];
    for (const place of order) {
      const ends = endpoints(place, previous);
      const leg = travel(previous, ends.entrance);
      const arrival = time + leg.min;
      const window = visitWindow(openIntervals(place), visitMinutes(place), arrival);
      const rejected = reason => {
        stops.push({ place, leg, arrival, reason, from: previous });
        penalty += REJECTED_PENALTY;
      };
      if (window.reason) { rejected(window.reason); continue; }
      if (window.end > to) { rejected({ code: "PAST_WINDOW_END", end: window.end }); continue; }
      if (returnToStay && window.end + travel(ends.exit, stay).min > to + RETURN_SLACK) { rejected({ code: "NO_RETURN", end: to }); continue; }
      stops.push({ place, leg, arrival, start: window.start, end: window.end, wait: window.wait, entrance: ends.entrance, exit: ends.exit, from: previous, leaves: time });
      time = window.end;
      previous = ends.exit;
    }
    const back = returnToStay ? (() => { const leg = travel(previous, stay); return { leg, arrival: time + leg.min, from: previous, leaves: time }; })() : null;
    const end = back ? back.arrival : time;
    return { stops, penalty, end, back, cost: penalty + end };
  }

  function preferencePenalty(place, start) {
    let distance = Infinity;
    for (const [opens, closes] of preferredIntervals(place)) distance = Math.min(distance, start < opens ? opens - start : start > closes ? start - closes : 0);
    return Number.isFinite(distance) ? Math.min(distance, MAX_PREFERENCE_PENALTY) : 0;
  }

  function cost(start, simulation) {
    let total = 0;
    let crossings = 0;
    let previous = start;
    const meals = [];
    const foodStarts = [];
    const crosses = (a, b) => {
      const left = sideOf(a);
      const right = sideOf(b);
      if (left !== right && left !== "c" && right !== "c") crossings++;
    };
    for (const stop of simulation.stops) {
      if (stop.reason) continue;
      total += stop.leg.min + (stop.wait || 0) * 0.5 + preferencePenalty(stop.place, stop.start);
      crosses(previous, stop.entrance || stop.place);
      if (stop.entrance && stop.exit && stop.entrance !== stop.exit && sideOf(stop.entrance) !== sideOf(stop.exit)) total += CROSSING_INSIDE_STOP_COST;
      if (isMeal(stop.place)) meals.push(stop.start);
      if (isFood(stop.place)) foodStarts.push(stop.start);
      previous = stop.exit || stop.place;
    }
    if (simulation.back) {
      total += simulation.back.leg.min;
      crosses(previous, stay);
    }
    for (let i = 1; i < foodStarts.length; i++) if (foodStarts[i] - foodStarts[i - 1] < FOOD_TOO_CLOSE_MINUTES) total += FOOD_TOO_CLOSE_COST;
    if (meals.some(minute => minute >= LUNCH[0] && minute <= LUNCH[1])) total -= MEAL_BONUS;
    if (meals.some(minute => minute >= DINNER[0] && minute <= DINNER[1])) total -= MEAL_BONUS;
    return total + crossings * DIVIDE_CROSSING_COST;
  }

  function reasonLeftOut(start, place, from, to) {
    const reach = travel(start, endpoints(place, start).entrance).min;
    const need = minimumVisit(listedMinutes(place));
    const arrival = from + reach;
    const intervals = openIntervals(place);
    if (intervals.some(([opens, closes]) => Math.max(opens, arrival) + need <= Math.min(closes, to))) return { code: "NO_TIME" };
    const openAtArrival = intervals.find(([opens, closes]) => opens <= arrival && arrival < closes);
    if (openAtArrival) return { code: "CLOSES_SOON", arrival, closes: openAtArrival[1] };
    const later = intervals.find(([opens]) => opens >= arrival);
    if (later && later[0] < 1740) return later[0] + need > to ? { code: "OPENS_AFTER_END", opens: later[0] } : { code: "OPENS_LATER", opens: later[0] };
    return { code: "CLOSED", arrival };
  }

  function build(start, candidates, from, to, returnToStay, seed) {
    const feasible = order => {
      const simulation = simulate(start, order, from, to, returnToStay);
      return simulation.penalty ? null : simulation;
    };
    let order = [];
    for (const id of seed ?? []) {
      const place = candidates.find(candidate => candidate.id === id);
      if (place && feasible([...order, place])) order = [...order, place];
    }
    let simulation = simulate(start, order, from, to, returnToStay);
    let currentCost = cost(start, simulation);
    const unused = new Set(candidates.filter(place => !order.includes(place)));
    const adopt = (nextOrder, nextSimulation) => {
      order = nextOrder;
      simulation = nextSimulation ?? simulate(start, nextOrder, from, to, returnToStay);
      currentCost = cost(start, simulation);
    };

    const insertCheapest = () => {
      for (let round = 0; round < 80 && unused.size && order.length < maxStops; round++) {
        let best = null;
        for (const place of unused) {
          for (let position = 0; position <= order.length; position++) {
            const attempt = [...order.slice(0, position), place, ...order.slice(position)];
            const attemptSimulation = simulate(start, attempt, from, to, returnToStay);
            if (attemptSimulation.penalty) continue;
            const ratio = (cost(start, attemptSimulation) - currentCost + listedMinutes(place) * 0.25 + 5) / value(place);
            if (!best || ratio < best.ratio) best = { ratio, place, attempt, attemptSimulation };
          }
        }
        if (!best) break;
        adopt(best.attempt, best.attemptSimulation);
        unused.delete(best.place);
      }
    };

    const improve = () => {
      let improved = true;
      for (let round = 0; improved && round < 6; round++) {
        improved = false;
        for (let i = 0; i < order.length; i++) {
          for (let j = 0; j < order.length; j++) {
            if (i === j) continue;
            const attempt = [...order];
            const [moved] = attempt.splice(i, 1);
            attempt.splice(j, 0, moved);
            const attemptSimulation = simulate(start, attempt, from, to, returnToStay);
            if (!attemptSimulation.penalty && cost(start, attemptSimulation) < currentCost - 0.5) { adopt(attempt, attemptSimulation); improved = true; }
          }
        }
        for (let i = 0; i < order.length - 1; i++) {
          for (let k = i + 1; k < order.length; k++) {
            const attempt = [...order.slice(0, i), ...order.slice(i, k + 1).reverse(), ...order.slice(k + 1)];
            const attemptSimulation = simulate(start, attempt, from, to, returnToStay);
            if (!attemptSimulation.penalty && cost(start, attemptSimulation) < currentCost - 0.5) { adopt(attempt, attemptSimulation); improved = true; }
          }
        }
      }
    };

    const swapForBetter = () => {
      const lowest = Math.min(...order.map(value));
      const better = [...unused].filter(place => value(place) > lowest).sort((a, b) => value(b) - value(a)).slice(0, 5);
      for (const candidate of better) {
        let best = null;
        for (const current of order) {
          if (value(current) >= value(candidate)) continue;
          const base = order.filter(place => place !== current);
          for (let position = 0; position <= base.length; position++) {
            const attempt = [...base.slice(0, position), candidate, ...base.slice(position)];
            const attemptSimulation = simulate(start, attempt, from, to, returnToStay);
            if (attemptSimulation.penalty) continue;
            const attemptCost = cost(start, attemptSimulation) - (value(candidate) - value(current)) * VALUE_IN_MINUTES;
            if (!best || attemptCost < best.cost) best = { cost: attemptCost, attempt, removed: current };
          }
        }
        if (best && best.cost < currentCost - 1) {
          adopt(best.attempt);
          unused.delete(candidate);
          unused.add(best.removed);
          return true;
        }
      }
      return false;
    };

    insertCheapest();
    improve();
    for (let round = 0; round < 8 && swapForBetter(); round++) {
      improve();
      insertCheapest();
    }

    const leftOut = new Map();
    for (const place of unused) {
      const reason = reasonLeftOut(start, place, from, to);
      leftOut.set(place, reason.code === "NO_TIME" && order.length >= maxStops ? { code: "PACE_LIMIT", maxStops, pace } : reason);
    }
    return { order, simulation, leftOut };
  }

  return { simulate, cost, build, reasonLeftOut };
}
