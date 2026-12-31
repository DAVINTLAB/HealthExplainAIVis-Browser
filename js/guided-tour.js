// Guided tour: highlights the main parts of the page, one step at a time (no external dependencies)
(function($){
	"use strict";

	// Change the number when the tour changes, so that returning visitors see the new version once
	const STORAGE_KEY = "healthexplainai-tour-seen-v2";

	// Article opened as an example during the tour (the first one displayed is used if it is missing)
	const EXAMPLE_ID = "abdullah2025anemia";

	const STEPS = [
		{ title: "Welcome to HealthExplainAI Vis Browser",
			text: "This interactive survey helps you explore studies that apply explainable AI and visual analytics in healthcare. This short tour shows how to use it." },
		{ target: "#entriesContainer", title: "The articles",
			text: "Each card is one article, shown by its main figures. Click a card to open it. Let's see an example." },
		{ article: true, target: "#entryDetailsModal .modal-content", title: "An open article",
			text: "Here you find the title, year, authors and main figures, plus the language, AI model, XAI methods and visualizations used in the study." },
		{ article: true, target: "#entryDetailsReferences", extra: "#entryDetailsUrls, #entryDetailsBibtex", title: "Reference, DOI and BibTeX",
			text: "Every article has its full reference, the link to the publication (DOI) and a BibTeX file ready to use in your citations." },
		{ target: "#displayedEntriesCount", title: "How many are displayed",
			text: "This number is updated every time you search or filter." },
		{ target: "#searchField", title: "Search",
			text: "Type a word to find articles, such as an author, a disease or part of a title. Use the \u00d7 to clear the search." },
		{ target: "#timeFilter", extra: "#timeChart, #timeFilterMin, #timeFilterMax", title: "Filter by year",
			text: "Drag the two handles to choose a period. The bars show how many articles there are in each year." },
		{ target: "#categoriesList", title: "Filter by category",
			text: "Click an icon to see only the articles in that category. Hover over it to read its name. In the same group, the site shows articles with any of the selected icons; across groups, articles must match all of them. With nothing selected, everything is shown." },
		{ target: "[data-target='#summaryTableModal']", title: "Summary table",
			text: "Compare all the articles and their categories in a single table." },
		{ target: "[data-target='#aboutModal']", title: "About",
			text: "Read about the project and see statistics about the collection." },
		{ target: "[data-target='#addEntryModal']", title: "Add entry",
			text: "Know an article that should be here? This form prepares the entry for you to send to us by e-mail." },
		{ target: "#startGuidedTour", title: "That's it!",
			text: "You can take this tour again at any time by clicking here." }
	];

	let steps = [], current = 0, ui = null, previousFocus = null;

	function isVisible(element){
		return element.length > 0 && element.is(":visible") && element[0].getBoundingClientRect().width > 0;
	}

	function remember(){
		try { localStorage.setItem(STORAGE_KEY, "1"); } catch (e) { /* storage may be blocked */ }
	}

	function wasSeen(){
		try { return localStorage.getItem(STORAGE_KEY) !== null; } catch (e) { return true; }
	}

	function build(){
		const root = $("<div class=\"guided-tour\"></div>");
		const highlight = $("<div class=\"guided-tour-highlight\"></div>");
		const box = $("<div class=\"guided-tour-box\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"guidedTourTitle\" aria-describedby=\"guidedTourText\" tabindex=\"-1\">"
			+ "<button type=\"button\" class=\"close guided-tour-close\" aria-label=\"Close tour\">&times;</button>"
			+ "<h4 id=\"guidedTourTitle\"></h4><p id=\"guidedTourText\"></p>"
			+ "<div class=\"guided-tour-footer\"><span class=\"guided-tour-progress\"></span>"
			+ "<span class=\"guided-tour-buttons\"><button type=\"button\" class=\"btn btn-default btn-sm guided-tour-back\">Back</button> "
			+ "<button type=\"button\" class=\"btn btn-primary btn-sm guided-tour-next\"></button></span></div></div>");
		root.append(highlight, box).appendTo("body");
		box.on("click", ".guided-tour-close", stop);
		box.on("click", ".guided-tour-back", function(){ go(current - 1); });
		box.on("click", ".guided-tour-next", function(){ go(current + 1); });
		return { root: root, highlight: highlight, box: box };
	}

	// Opens the example article for the steps that need it, and closes it for the others
	function toggleArticle(show){
		const modal = $("#entryDetailsModal");
		if (show === modal.hasClass("in")) return;
		modal.removeClass("fade"); // no animation, so that the position can be measured right away
		if (show) {
			displayEntryDetails(entriesMap[EXAMPLE_ID] ? EXAMPLE_ID : $("#entriesContainer .content-entry").first().data("id"));
			$(document).off("focusin.bs.modal"); // the keyboard focus must stay in the tour
			$("#entryDetailsThumbnail").one("load", place);
			setTimeout(place, 400); // the dialog may still move slightly while it opens
		} else {
			modal.modal("hide");
		}
		modal.addClass("fade");
	}

	function start(){
		if (ui) return;
		$(".modal.in").modal("hide");
		previousFocus = document.activeElement;
		// Parts that are hidden (for instance, the menu on small screens) are skipped
		steps = STEPS.filter(function(s){ return !s.target || s.article || isVisible($(s.target).first()); });
		ui = build();
		$(document).on("keydown.guidedTour", onKey);
		$(window).on("resize.guidedTour scroll.guidedTour", place);
		go(0);
	}

	function stop(){
		if (!ui) return;
		remember();
		$(document).off(".guidedTour");
		$(window).off(".guidedTour");
		toggleArticle(false);
		ui.root.remove();
		ui = null;
		if (previousFocus && previousFocus.focus) previousFocus.focus();
	}

	function go(index){
		if (index < 0) return;
		if (index >= steps.length) { stop(); return; }
		current = index;
		const step = steps[index];
		ui.box.find("#guidedTourTitle").text(step.title);
		ui.box.find("#guidedTourText").text(step.text);
		ui.box.find(".guided-tour-progress").text((index + 1) + " of " + steps.length);
		ui.box.find(".guided-tour-back").toggle(index > 0);
		ui.box.find(".guided-tour-next").text(index === 0 ? "Start" : index === steps.length - 1 ? "Finish" : "Next");
		toggleArticle(!!step.article);
		if (step.target) $(step.target)[0].scrollIntoView({ block: "nearest" });
		place();
		ui.box.trigger("focus");
	}

	// Area covered by the target (and its related elements), limited to the visible window
	function area(step){
		const r = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
		$(step.target).first().add(step.extra || []).each(function(){
			const b = this.getBoundingClientRect();
			r.left = Math.min(r.left, b.left); r.top = Math.min(r.top, b.top);
			r.right = Math.max(r.right, b.right); r.bottom = Math.max(r.bottom, b.bottom);
		});
		const pad = 6;
		r.left = Math.max(r.left - pad, 2); r.top = Math.max(r.top - pad, 2);
		r.right = Math.min(r.right + pad, document.documentElement.clientWidth - 2);
		r.bottom = Math.min(r.bottom + pad, document.documentElement.clientHeight - 2);
		return r;
	}

	function place(){
		if (!ui) return;
		const step = steps[current], W = document.documentElement.clientWidth, H = document.documentElement.clientHeight, gap = 14;
		const w = ui.box.outerWidth(), h = ui.box.outerHeight();
		let left = (W - w) / 2, top = (H - h) / 2;
		ui.root.toggleClass("guided-tour-centered", !step.target);
		if (step.target) {
			const r = area(step);
			ui.highlight.css({ left: r.left, top: r.top, width: r.right - r.left, height: r.bottom - r.top });
			if (W - r.right >= w + gap) { left = r.right + gap; top = r.top; }
			else if (H - r.bottom >= h + gap) { left = r.left; top = r.bottom + gap; }
			else if (r.top >= h + gap) { left = r.left; top = r.top - h - gap; }
			else if (r.left >= w + gap) { left = r.left - w - gap; top = r.top; }
			else if (step.article) { top = H - h - 10; }
		}
		ui.box.css({ left: Math.max(10, Math.min(left, W - w - 10)), top: Math.max(10, Math.min(top, H - h - 10)) });
	}

	function onKey(e){
		if (e.key === "Escape") stop();
		else if (e.key === "ArrowRight") go(current + 1);
		else if (e.key === "ArrowLeft") go(current - 1);
		else if (e.key === "Tab") {
			// Keep the keyboard focus inside the tour
			const buttons = ui.box.find("button:visible"), i = buttons.index(document.activeElement);
			buttons.eq((i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length).trigger("focus");
		}
		else return;
		e.preventDefault();
	}

	$(function(){
		$("#startGuidedTour").on("click", function(e){ e.preventDefault(); start(); });
		// Shown automatically on the first visit, or always with "?tour" in the address, once the articles are loaded
		if (/[?&]tour\b/.test(location.search) || !wasSeen()) {
			let tries = 0;
			const timer = setInterval(function(){
				if ($("#entriesContainer .content-entry").length > 0) { clearInterval(timer); if (!$(".modal.in").length) start(); }
				else if (++tries > 40) clearInterval(timer);
			}, 250);
		}
	});
})(jQuery);
