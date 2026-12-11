import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	beginHero,
	cancelHero,
	heroNavigationStarted,
	isHeroArriving,
	landHero,
} from "../hero-transition";

/** Elements holding a view-transition name, as `name:id`. */
function namedElements() {
	return [...document.querySelectorAll<HTMLElement>("[data-hero]")]
		.filter((element) => element.style.getPropertyValue("view-transition-name"))
		.map(
			(element) =>
				`${element.style.getPropertyValue("view-transition-name")}:${element.id}`,
		);
}

function byId<T extends Element>(id: string) {
	const element = document.getElementById(id);
	if (!element) throw new Error(`#${id} missing`);

	return element as unknown as T;
}

describe("hero transition lifecycle", () => {
	let router: { shouldViewTransition?: unknown };

	beforeEach(() => {
		router = { shouldViewTransition: true };
		Object.assign(document, { startViewTransition: () => {} });

		document.body.innerHTML = `
			<article data-hero-source>
				<a id="card-link" href="/audio/a">
					<div id="card-art" data-hero="art"></div>
					<span id="card-title" data-hero="title">A</span>
				</a>
				<p id="card-creator" data-hero="creator">Someone</p>
			</article>
			<section id="page">
				<div id="page-art" data-hero="art"></div>
				<h1 id="page-title" data-hero="title">A</h1>
			</section>
		`;
	});

	afterEach(() => {
		cancelHero(router);
		Reflect.deleteProperty(document, "startViewTransition");
	});

	it("names only the clicked source, then hands the names to the page", () => {
		beginHero("a", byId("card-link"));

		expect(namedElements()).toEqual([
			"hero-art:card-art",
			"hero-title:card-title",
			"hero-creator:card-creator",
		]);

		landHero("a", byId("page"));

		expect(namedElements()).toEqual([
			"hero-art:page-art",
			"hero-title:page-title",
		]);
		expect(isHeroArriving()).toBe(false);
	});

	it("keeps going when the navigation is its own", () => {
		beginHero("a", byId("card-link"));
		heroNavigationStarted(router, "/audio/a");

		expect(isHeroArriving()).toBe(true);
		expect(router.shouldViewTransition).toBe(true);
	});

	it("cancels when another navigation, such as Back, starts first", () => {
		beginHero("a", byId("card-link"));
		heroNavigationStarted(router, "/library");

		expect(isHeroArriving()).toBe(false);
		expect(namedElements()).toEqual([]);
		// Otherwise the router animates the page Back returns to.
		expect(router.shouldViewTransition).toBeUndefined();
	});

	it("does not land on a page after it was cancelled", () => {
		beginHero("a", byId("card-link"));
		cancelHero(router);
		landHero("a", byId("page"));

		expect(namedElements()).toEqual([]);
	});

	it("leaves the router alone when no hero navigation is in flight", () => {
		cancelHero(router);
		heroNavigationStarted(router, "/library");

		expect(router.shouldViewTransition).toBe(true);
	});

	it("does nothing where the browser has no view transitions", () => {
		Reflect.deleteProperty(document, "startViewTransition");
		beginHero("a", byId("card-link"));

		expect(isHeroArriving()).toBe(false);
		expect(namedElements()).toEqual([]);
	});
});
