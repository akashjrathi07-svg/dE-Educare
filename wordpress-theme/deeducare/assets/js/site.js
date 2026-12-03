/* DE Educare · front-end behaviour. No dependencies. Everything works as plain links/HTML without it. */
( function () {
	'use strict';

	var $ = function ( sel, root ) { return ( root || document ).querySelector( sel ); };
	var $$ = function ( sel, root ) { return Array.prototype.slice.call( ( root || document ).querySelectorAll( sel ) ); };
	var CFG = window.DE_SITE || {};
	var HEADER_OFFSET = 130;
	var reduceMotion = window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

	/* ---------- Meta Pixel events (the pixel itself loads in the page head, see inc/pixel.php) ---------- */
	// Meta event name → Google Analytics 4 event name.
	var GA4 = { Lead: 'generate_lead', Contact: 'contact', GoToCheckout: 'go_to_checkout', StartSignup: 'start_signup', StartFreeTest: 'start_free_test' };
	function track( name, params, custom ) {
		if ( window.fbq ) { window.fbq( custom ? 'trackCustom' : 'track', name, params || {} ); }
		if ( window.gtag && GA4[ name ] ) { window.gtag( 'event', GA4[ name ], params || {} ); }
	}
	document.addEventListener( 'click', function ( e ) {
		var a = e.target.closest && e.target.closest( 'a[href]' );
		if ( ! a ) { return; }
		var href = a.href;
		if ( /^(tel:|mailto:)|wa\.me\/|whatsapp\.com\//.test( href ) ) {
			track( 'Contact', { content_name: /^tel:/.test( href ) ? 'phone' : /^mailto:/.test( href ) ? 'email' : 'whatsapp' } );
		} else if ( CFG.portal && href.indexOf( CFG.portal ) === 0 ) {
			var path = href.slice( CFG.portal.length );
			if ( /^\/checkout/.test( path ) ) { track( 'GoToCheckout', { content_name: ( /[?&]plan=([^&#]+)/.exec( path ) || [] )[ 1 ] || '' }, true ); }
			else if ( /^\/(signup|login)/.test( path ) ) { track( 'StartSignup', {}, true ); }
			else if ( /^\/(test|daily)/.test( path ) ) { track( 'StartFreeTest', {}, true ); }
		}
	} );
	// Call-back form on the Contact page comes back with ?callback=sent.
	if ( /[?&]callback=sent/.test( window.location.search ) ) { track( 'Lead', { content_name: 'call-back' } ); }

	/* ---------- Toast ---------- */
	var toastTimer;
	function toast( text ) {
		var box = $( '[data-toast-box]' );
		if ( ! box ) { return; }
		box.textContent = text;
		box.hidden = false;
		clearTimeout( toastTimer );
		toastTimer = setTimeout( function () { box.hidden = true; }, 2400 );
	}
	document.addEventListener( 'click', function ( e ) {
		var t = e.target.closest( '[data-toast]' );
		if ( t ) { e.preventDefault(); toast( t.getAttribute( 'data-toast' ) ); }
	} );

	/* ---------- Smooth in-page scrolling ---------- */
	function scrollToEl( el ) {
		if ( ! el ) { return; }
		var top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
		window.scrollTo( { top: top, behavior: reduceMotion ? 'auto' : 'smooth' } );
	}
	function scrollToHash( hash ) {
		var id = ( hash || '' ).replace( /^#/, '' );
		if ( ! id ) { return false; }
		var el = document.getElementById( id );
		if ( ! el ) { return false; }
		scrollToEl( el );
		return true;
	}
	document.addEventListener( 'click', function ( e ) {
		var a = e.target.closest( 'a[href^="#"]' );
		if ( ! a || a.hasAttribute( 'data-toast' ) || a.getAttribute( 'href' ) === '#' ) { return; }
		if ( a.hasAttribute( 'data-activate' ) ) { return; } // handled below
		if ( scrollToHash( a.getAttribute( 'href' ) ) ) {
			e.preventDefault();
			history.replaceState( null, '', a.getAttribute( 'href' ) );
		}
	} );

	/* ---------- Mega menu ---------- */
	var mega = $( '#de-mega' );
	var toggles = $$( '[data-mega-toggle]' );
	function setMega( open ) {
		if ( ! mega ) { return; }
		mega.hidden = ! open;
		toggles.forEach( function ( b ) { b.setAttribute( 'aria-expanded', open ? 'true' : 'false' ); } );
	}
	toggles.forEach( function ( b ) {
		b.addEventListener( 'click', function ( e ) { e.stopPropagation(); setMega( mega.hidden ); } );
	} );
	document.addEventListener( 'click', function ( e ) {
		if ( mega && ! mega.hidden && ! e.target.closest( '#de-mega' ) ) { setMega( false ); }
	} );
	document.addEventListener( 'keydown', function ( e ) {
		if ( e.key === 'Escape' && mega && ! mega.hidden ) { setMega( false ); toggles[ 0 ] && toggles[ 0 ].focus(); }
	} );

	/* ---------- Countdown (kept fresh on cached pages) ---------- */
	if ( CFG.examDate ) {
		var target = new Date( CFG.examDate + 'T00:00:00' );
		var now = new Date();
		now.setHours( 0, 0, 0, 0 );
		var days = Math.max( 0, Math.ceil( ( target - now ) / 864e5 ) );
		$$( '[data-countdown]' ).forEach( function ( el ) { el.textContent = String( days ); } );
	}

	/* ---------- Generic tabs ---------- */
	function activate( group, key ) {
		$$( '[data-tab-group="' + group + '"]' ).forEach( function ( b ) {
			b.setAttribute( 'aria-selected', b.getAttribute( 'data-tab' ) === key ? 'true' : 'false' );
		} );
		$$( '[data-panel-group="' + group + '"]' ).forEach( function ( p ) {
			p.hidden = p.getAttribute( 'data-panel' ) !== key;
		} );
	}
	document.addEventListener( 'click', function ( e ) {
		var b = e.target.closest( '[data-tab-group][data-tab]' );
		if ( b ) { activate( b.getAttribute( 'data-tab-group' ), b.getAttribute( 'data-tab' ) ); }
	} );
	document.addEventListener( 'keydown', function ( e ) {
		var b = e.target.closest && e.target.closest( '[data-tab-group][data-tab]' );
		if ( ! b || ( e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' ) ) { return; }
		var all = $$( '[data-tab-group="' + b.getAttribute( 'data-tab-group' ) + '"]' );
		var next = all[ ( all.indexOf( b ) + ( e.key === 'ArrowRight' ? 1 : all.length - 1 ) ) % all.length ];
		next.focus();
		next.click();
	} );

	/* Syllabus topic → open its topic tests and scroll to them. */
	document.addEventListener( 'click', function ( e ) {
		var a = e.target.closest( '[data-activate]' );
		if ( ! a ) { return; }
		e.preventDefault();
		a.getAttribute( 'data-activate' ).split( ' ' ).forEach( function ( pair ) {
			var i = pair.lastIndexOf( ':' );
			activate( pair.slice( 0, i ), pair.slice( i + 1 ) );
		} );
		scrollToHash( a.getAttribute( 'href' ) );
	} );

	/* ---------- Home hero exam picker ---------- */
	var picker = $( '[data-picker]' );
	if ( picker ) {
		var coarse = window.matchMedia && window.matchMedia( '(hover: none)' ).matches;
		var pick = function ( i ) {
			$$( '[data-pick]', picker ).forEach( function ( b ) { b.setAttribute( 'aria-selected', b.getAttribute( 'data-pick' ) === i ? 'true' : 'false' ); } );
			$$( '[data-pick-panel]', picker ).forEach( function ( p ) { p.hidden = p.getAttribute( 'data-pick-panel' ) !== i; } );
		};
		$$( '[data-pick]', picker ).forEach( function ( b ) {
			var i = b.getAttribute( 'data-pick' );
			b.addEventListener( 'mouseenter', function () { pick( i ); } );
			b.addEventListener( 'focus', function () { pick( i ); } );
			b.addEventListener( 'click', function ( e ) {
				// On touch screens the first tap previews the exam; the banner button opens it.
				if ( coarse && b.getAttribute( 'aria-selected' ) !== 'true' ) { e.preventDefault(); pick( i ); }
			} );
		} );
	}

	/* ---------- OMET switcher (SNAP / NMAT / XAT / CMAT) ---------- */
	var ometRoot = $( '[data-omet-root]' );
	if ( ometRoot && ometRoot.getAttribute( 'data-omet-root' ) ) {
		var setOmet = function ( key, push ) {
			if ( ! $( '[data-omet="' + key + '"]', ometRoot ) ) { return; }
			$$( '[data-omet]', ometRoot ).forEach( function ( b ) { b.setAttribute( 'aria-selected', b.getAttribute( 'data-omet' ) === key ? 'true' : 'false' ); } );
			$$( '[data-omet-panel]', ometRoot ).forEach( function ( p ) {
				var on = p.getAttribute( 'data-omet-panel' ) === key;
				p.hidden = ! on;
				// Section anchors (#tests, #overview…) always point at the visible exam.
				$$( '[data-sec]', p ).forEach( function ( s ) {
					if ( on ) { s.id = s.getAttribute( 'data-sec' ); } else { s.removeAttribute( 'id' ); }
				} );
			} );
			var btn = $( '[data-omet="' + key + '"]', ometRoot );
			$$( '[data-omet-name]', ometRoot ).forEach( function ( n ) { n.textContent = btn.textContent; } );
			if ( push ) {
				var url = new URL( window.location.href );
				url.searchParams.set( 'exam', key );
				url.hash = '';
				history.replaceState( null, '', url );
			}
		};
		$$( '[data-omet]', ometRoot ).forEach( function ( b ) {
			b.addEventListener( 'click', function () { setOmet( b.getAttribute( 'data-omet' ), true ); } );
		} );
		var fromHash = window.location.hash.replace( '#', '' );
		if ( fromHash && $( '[data-omet="' + fromHash + '"]', ometRoot ) ) { setOmet( fromHash, false ); }
	}

	/* ---------- OMET page built from blocks: one exam section at a time ---------- */
	var ometSecs = $$( '.de-omet-sec[id]' );
	if ( ometSecs.length > 1 ) {
		var showOmet = function ( key, scroll ) {
			var target = null;
			ometSecs.forEach( function ( sec ) {
				var on = sec.id === key;
				sec.hidden = ! on;
				if ( on ) { target = sec; }
			} );
			$$( '.de-omet-jump a, .de-secnav a' ).forEach( function ( a ) {
				var h = a.getAttribute( 'href' ) || '';
				if ( ometSecs.some( function ( sec ) { return '#' + sec.id === h; } ) ) { a.setAttribute( 'aria-current', '#' + key === h ? 'true' : 'false' ); }
			} );
			if ( scroll && target ) { target.scrollIntoView( { behavior: 'smooth', block: 'start' } ); }
		};
		var ometFromHash = function ( hash ) {
			var id = ( hash || '' ).replace( '#', '' );
			var hit = null;
			ometSecs.forEach( function ( sec ) { if ( id === sec.id || id.indexOf( sec.id + '-' ) === 0 ) { hit = sec.id; } } );
			return hit;
		};
		showOmet( ometFromHash( window.location.hash ) || ometSecs[ 0 ].id, false );
		document.addEventListener( 'click', function ( e ) {
			var a = e.target.closest( 'a[href^="#"]' );
			var key = a && ometFromHash( a.getAttribute( 'href' ) );
			if ( ! key ) { return; }
			e.preventDefault();
			showOmet( key, true );
			if ( history.replaceState ) { history.replaceState( null, '', a.getAttribute( 'href' ) ); }
			var inner = document.getElementById( a.getAttribute( 'href' ).slice( 1 ) );
			if ( inner && inner.id !== key ) { inner.scrollIntoView( { behavior: 'smooth', block: 'start' } ); }
		} );
	}

	/* ---------- Sticky section nav: highlight the section in view ---------- */
	// Links in an editable section nav (paragraph of #anchor links) work the same way.
	$$( '.de-secnav a[href^="#"]:not([data-secnav-link])' ).forEach( function ( a ) { a.setAttribute( 'data-secnav-link', a.getAttribute( 'href' ).slice( 1 ) ); } );
	var secLinks = $$( '[data-secnav-link]' );
	if ( secLinks.length ) {
		var spy = function () {
			var current = secLinks[ 0 ].getAttribute( 'data-secnav-link' );
			secLinks.forEach( function ( a ) {
				var el = document.getElementById( a.getAttribute( 'data-secnav-link' ) );
				if ( el && el.offsetParent && el.getBoundingClientRect().top <= HEADER_OFFSET + 10 ) { current = a.getAttribute( 'data-secnav-link' ); }
			} );
			secLinks.forEach( function ( a ) {
				var on = a.getAttribute( 'data-secnav-link' ) === current;
				if ( on && ! a.classList.contains( 'is-active' ) && a.scrollIntoView ) {
					a.parentNode.scrollTo( { left: a.offsetLeft - 24, behavior: 'auto' } );
				}
				a.classList.toggle( 'is-active', on );
			} );
		};
		var ticking = false;
		window.addEventListener( 'scroll', function () {
			if ( ticking ) { return; }
			ticking = true;
			requestAnimationFrame( function () { spy(); ticking = false; } );
		}, { passive: true } );
		spy();
	}

	/* ---------- Free questions ---------- */
	$$( '[data-fq]' ).forEach( function ( fq ) {
		var answered = 0, correct = 0;
		var updateScore = function () {
			$$( '[data-fq-score]', fq ).forEach( function ( s ) { s.textContent = correct + ' / ' + answered + ' correct'; } );
		};
		$$( '[data-fq-q]', fq ).forEach( function ( q ) {
			var right = parseInt( q.getAttribute( 'data-answer' ), 10 );
			$$( '[data-opt]', q ).forEach( function ( o ) {
				o.addEventListener( 'click', function () {
					var picked = parseInt( o.getAttribute( 'data-opt' ), 10 );
					$$( '[data-opt]', q ).forEach( function ( x ) {
						var i = parseInt( x.getAttribute( 'data-opt' ), 10 );
						x.disabled = true;
						if ( i === right ) { x.classList.add( 'is-right' ); } else if ( i === picked ) { x.classList.add( 'is-wrong' ); }
					} );
					var v = $( '[data-fq-verdict]', q );
					var ok = picked === right;
					v.textContent = ok ? 'Correct' : 'Not quite. Correct answer: ' + 'ABCD'.charAt( right );
					v.className = 'de-fq__verdict ' + ( ok ? 'is-right' : 'is-wrong' );
					$( '[data-fq-sol]', q ).open = true;
					answered++;
					if ( ok ) { correct++; }
					updateScore();
				} );
			} );
		} );
		$$( '[data-fq-set]', fq ).forEach( function ( set ) {
			var qs = $$( '[data-fq-q]', set ), i = 0;
			var show = function ( n ) { i = n; qs.forEach( function ( q, k ) { q.hidden = k !== n; } ); };
			$( '[data-fq-prev]', set ).addEventListener( 'click', function () { show( Math.max( 0, i - 1 ) ); } );
			var next = $( '[data-fq-next]', set );
			next.addEventListener( 'click', function () {
				if ( i < qs.length - 1 ) { show( i + 1 ); } else { toast( next.getAttribute( 'data-end-toast' ) ); }
			} );
		} );
	} );

	/* ---------- Percentile predictor → college predictor ---------- */
	$$( '[data-predict]' ).forEach( function ( box ) {
		var table = JSON.parse( box.getAttribute( 'data-table' ) );
		var data = JSON.parse( box.getAttribute( 'data-colleges' ) );
		var inputs = $$( '[data-pred-input]', box );
		var cpPct = $( '[data-cp-pct]', box );
		var cpExam = $( '[data-cp-exam]', box );
		var touched = false; // stop syncing once the student types their own percentile
		var toPct = function ( score ) {
			for ( var k = 0; k < table.length - 1; k++ ) {
				var hs = table[ k ][ 0 ], hp = table[ k ][ 1 ], ls = table[ k + 1 ][ 0 ], lp = table[ k + 1 ][ 1 ];
				if ( score >= hs ) { return hp; }
				if ( score >= ls ) { return lp + ( ( score - ls ) / ( hs - ls ) ) * ( hp - lp ); }
			}
			return table[ table.length - 1 ][ 1 ];
		};
		var fill = function ( ul, list ) {
			ul.innerHTML = '';
			if ( ! list.length ) { var e = document.createElement( 'li' ); e.className = 'is-empty'; e.textContent = '—'; ul.appendChild( e ); }
			list.forEach( function ( c ) {
				var li = document.createElement( 'li' );
				var n = document.createElement( 'span' ); n.textContent = c[ 0 ];
				var v = document.createElement( 'span' ); v.className = 'de-cp__cut'; v.textContent = c[ 3 ].toFixed( c[ 3 ] % 1 ? 1 : 0 ) + '+';
				li.appendChild( n ); li.appendChild( v ); ul.appendChild( li );
			} );
		};
		var colleges = function () {
			var exam = cpExam.value;
			var pct = Math.min( 100, Math.max( 0, parseFloat( cpPct.value ) || 0 ) );
			var relax = data.relax[ $( '[data-cp-cat]', box ).value ] || 0;
			var acad = $$( '[data-cp-acad]', box ).map( function ( el ) { return parseFloat( el.value ) || 0; } );
			var avg = acad.reduce( function ( a, b ) { return a + b; }, 0 ) / acad.length;
			var wx = parseFloat( $( '[data-cp-wx]', box ).value ) || 0;
			// Profile adjustment for colleges that weigh academics and work experience (IIMs, SPJIMR, MDI…).
			var prof = ( avg >= 90 ? 0.4 : avg >= 80 ? 0 : avg >= 70 ? -0.6 : -1.2 ) + ( wx >= 12 && wx <= 36 ? 0.3 : wx > 36 ? 0.1 : 0 );
			var good = [], mid = [], reach = [];
			( data[ exam ] || [] ).forEach( function ( c ) {
				var cut = Math.max( 50, c[ 1 ] - relax );
				var diff = pct + ( c[ 2 ] ? prof : 0 ) - cut;
				var row = [ c[ 0 ], c[ 1 ], c[ 2 ], cut ];
				if ( diff >= 0.5 ) { good.push( row ); } else if ( diff >= -0.8 ) { mid.push( row ); } else { reach.push( row ); }
			} );
			fill( $( '[data-cp-good]', box ), good.slice( 0, 6 ) );
			fill( $( '[data-cp-mid]', box ), mid.slice( 0, 5 ) );
			fill( $( '[data-cp-reach]', box ), reach.slice( -3 ).reverse() );
		};
		var calc = function () {
			var score = inputs.reduce( function ( s, el ) { return s + ( parseFloat( el.value ) || 0 ); }, 0 );
			var pct = toPct( score );
			$( '[data-pred-score]', box ).textContent = String( Math.round( score * 100 ) / 100 );
			$( '[data-pred-pct]', box ).textContent = pct.toFixed( 1 );
			if ( ! touched && cpExam.value === 'cat' ) { cpPct.value = pct.toFixed( 1 ); }
			colleges();
		};
		inputs.forEach( function ( el ) { el.addEventListener( 'input', calc ); } );
		cpPct.addEventListener( 'input', function () { touched = true; } );
		$$( 'input, select', $( '[data-cp]', box ) ).forEach( function ( el ) { el.addEventListener( 'input', colleges ); el.addEventListener( 'change', colleges ); } );
		calc();
	} );

	/* ---------- Details and offers form ---------- */
	var lead = $( '[data-lead-dialog]' );
	if ( lead ) {
		// label: the button that opened the form, saved with the lead so the team knows where it came from.
		var openLead = function ( interest, label ) {
			var pick = $( '[data-lead-interest]', lead );
			var alias = {};
			try { alias = JSON.parse( pick.getAttribute( 'data-alias' ) || '{}' ); } catch ( x ) {}
			interest = alias[ interest ] || interest;
			if ( interest && $$( 'option', pick ).some( function ( o ) { return o.value === interest; } ) ) { pick.value = interest; }
			$( '[data-lead-page]', lead ).value = window.location.href.split( '#' )[ 0 ];
			$( '[data-lead-name]', lead ).value = 'Pop-up form' + ( label ? ': ' + label : '' );
			if ( lead.showModal ) { if ( ! lead.open ) { lead.showModal(); } } else { lead.setAttribute( 'open', '' ); }
			var first = $( 'input[name="name"]', lead );
			if ( first ) { first.focus(); }
		};
		var closeLead = function () { if ( lead.close ) { lead.close(); } else { lead.removeAttribute( 'open' ); } };
		document.addEventListener( 'click', function ( e ) {
			var b = e.target.closest( '[data-lead], a[href^="#enquire"]' );
			if ( ! b ) { return; }
			e.preventDefault();
			// Buttons in editable pages link to #enquire-<programme id>.
			openLead( b.hasAttribute( 'data-lead' ) ? b.getAttribute( 'data-lead' ) : b.getAttribute( 'href' ).replace( /^#enquire-?/, '' ), ( b.textContent || '' ).replace( /\s+/g, ' ' ).trim().slice( 0, 60 ) );
		} );
		$( '[data-lead-close]', lead ).addEventListener( 'click', closeLead );
		lead.addEventListener( 'click', function ( e ) { if ( e.target === lead ) { closeLead(); } } );
		if ( lead.hasAttribute( 'data-open' ) || /^#enquire(-|$)/.test( window.location.hash ) ) { openLead( window.location.hash.replace( /^#enquire-?/, '' ) ); }
	}
	$$( '[data-lead-form]' ).forEach( function ( lform ) {
		var pageIn = $( '[data-lead-page]', lform );
		if ( pageIn && ! pageIn.value ) { pageIn.value = window.location.href.split( '#' )[ 0 ]; }
		lform.addEventListener( 'submit', function ( e ) {
			if ( ! window.fetch || ! window.FormData ) { return; } // plain POST fallback
			e.preventDefault();
			var err = $( '[data-lead-err]', lform ), ok = $( '[data-lead-ok]', lform ), btn = $( '[data-lead-submit]', lform );
			err.hidden = true;
			var body = {};
			new FormData( lform ).forEach( function ( v, k ) { body[ k ] = v; } );
			var qs = new URLSearchParams( window.location.search );
			[ 'utm_source', 'utm_medium', 'utm_campaign' ].forEach( function ( k ) { if ( qs.get( k ) ) { body[ k ] = qs.get( k ); } } );
			btn.disabled = true;
			btn.textContent = 'Sending…';
			fetch( CFG.leadUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify( body ) } )
				.then( function ( r ) { return r.json().then( function ( d ) { return { ok: r.ok, d: d }; } ); } )
				.then( function ( res ) {
					if ( ! res.ok ) { throw new Error( ( res.d && res.d.message ) || 'Please check the form and try again.' ); }
					ok.hidden = false;
					btn.hidden = true;
					track( 'Lead', { content_name: body.interest || 'enquiry' } );
					$$( '.de-enq__grid', lform ).forEach( function ( g ) { g.hidden = true; } );
				} )
				.catch( function ( x ) { err.textContent = x.message || 'Could not send. Please WhatsApp us instead.'; err.hidden = false; } )
				.then( function () { btn.disabled = false; btn.textContent = 'Send enquiry'; } );
		} );
	} );

	/* ---------- Reviews filter ---------- */
	var rv = $( '[data-reviews]' );
	if ( rv ) {
		var showAll = $( '[data-rv-all]', rv );
		$$( '[data-rv-filter]', rv ).forEach( function ( b ) {
			b.addEventListener( 'click', function () {
				var k = b.getAttribute( 'data-rv-filter' );
				$$( '[data-rv-filter]', rv ).forEach( function ( x ) { x.setAttribute( 'aria-pressed', x === b ? 'true' : 'false' ); } );
				$$( '[data-rv]', rv ).forEach( function ( c ) { c.hidden = k ? c.getAttribute( 'data-rv' ) !== k : c.hasAttribute( 'data-rv-more' ) && !! showAll; } );
			} );
		} );
		if ( showAll ) {
			showAll.addEventListener( 'click', function () {
				$$( '[data-rv-more]', rv ).forEach( function ( c ) { c.hidden = false; c.removeAttribute( 'data-rv-more' ); } );
				showAll.remove();
				showAll = null;
			} );
		}
	}

	/* ---------- Shared login: show "Hi Akash · Dashboard" when signed in on the portal ---------- */
	// The portal's de_session cookie is shared across *.deeducare.com; the portal answers with a first name only.
	if ( CFG.portal && window.fetch ) {
		fetch( CFG.portal + '/api/public/me', { credentials: 'include' } )
			.then( function ( r ) { return r.ok ? r.json() : null; } )
			.then( function ( me ) {
				if ( ! me || ! me.signedIn ) { return; }
				$$( '[data-de-auth="signin"]' ).forEach( function ( a ) {
					a.textContent = 'Hi ' + me.firstName;
					a.href = CFG.portal + '/profile';
				} );
				$$( '[data-de-auth="join"]' ).forEach( function ( a ) {
					a.textContent = 'Go to dashboard';
					a.href = CFG.portal + '/';
				} );
			} )
			.catch( function () {} );
	}

	/* ---------- Plan finder: three choices → one recommended plan ---------- */
	$$( '[data-finder]' ).forEach( function ( box ) {
		var recs = JSON.parse( box.getAttribute( 'data-recs' ) || '{}' );
		var pick = function ( k ) { var b = $( '[data-finder-' + k + '][aria-pressed="true"]', box ); return b ? b.getAttribute( 'data-finder-' + k ) : ''; };
		var choose = function () {
			var exam = pick( 'exam' ), stage = pick( 'stage' ), want = pick( 'want' );
			var id, alt, why;
			if ( want === 'coach' ) {
				id = { cat: 'cat-coaching-2027', cet: stage === 'final' ? 'cet-crash' : 'cet-coaching-2028', both: 'mba-plus', snap: 'cat-coaching-2027' }[ exam ];
				alt = exam === 'snap' ? 'om-single' : exam === 'cet' ? 'cet-ts' : exam === 'both' ? 'cet-crash' : 'cat-ts';
				why = { cat: 'Live classes, mentors and the full CAT Test Series.', cet: stage === 'final' ? 'Close to the exam? The crash course covers speed and attempt strategy fast.' : 'A full year of CET classes with the CET Test Series.', both: 'One programme for CAT and MBA-CET together.', snap: 'SNAP has no separate coaching: CAT coaching covers its syllabus. Add SNAP 15 Mocks before the exam.' }[ exam ];
			} else if ( exam === 'snap' ) {
				id = 'om-single'; why = 'SNAP rewards speed: 15 full-length mocks in the real SNAP timing.';
			} else if ( exam === 'cet' ) {
				id = 'cet-ts'; alt = stage === 'final' && recs[ 'cet-crash' ] ? 'cet-crash' : ''; why = 'CET is about attempts: 30 mocks and 40 sectionals build speed.';
			} else {
				id = want === 'mocks' && stage !== 'start' ? 'cat-10' : 'cat-ts';
				alt = exam === 'both' ? 'cet-ts' : ( id === 'cat-10' ? 'cat-ts' : '' );
				why = id === 'cat-10' ? 'You know the syllabus: full-length mocks give you exam-day practice.' : stage === 'start' ? 'Starting out? Topic tests and sectionals come before full mocks.' : 'Sectionals and topic tests fix weak areas between mocks.';
				if ( exam === 'both' ) { why += ' Add the CET Test Series for MBA-CET.'; }
			}
			var r = recs[ id ];
			if ( ! r ) { return; }
			$( '[data-finder-name]', box ).textContent = r.name;
			$( '[data-finder-price]', box ).textContent = r.price;
			$( '[data-finder-desc]', box ).textContent = r.desc;
			$( '[data-finder-why]', box ).textContent = why;
			var cta = $( '[data-finder-cta]', box );
			cta.textContent = r.cta;
			if ( r.lead ) { cta.setAttribute( 'href', '#enquire-' + r.lead ); } else { cta.setAttribute( 'href', r.url ); }
			var a2 = $( '[data-finder-alt]', box ), ra = alt && recs[ alt ];
			a2.hidden = ! ra;
			if ( ra ) { a2.textContent = 'Also consider ' + ra.name + ' · ' + ra.price + ' →'; a2.setAttribute( 'href', ra.lead ? '#enquire-' + ra.lead : ra.url ); }
			var out = $( '.de-finder__out', box );
			if ( out.animate && ! reduceMotion ) { out.animate( [ { transform: 'scale(.98)', opacity: .6 }, { transform: 'none', opacity: 1 } ], { duration: 260, easing: 'ease-out' } ); }
		};
		box.addEventListener( 'click', function ( e ) {
			var b = e.target.closest( '.de-chip' );
			if ( ! b ) { return; }
			$$( '.de-chip', b.parentNode ).forEach( function ( c ) { c.setAttribute( 'aria-pressed', c === b ? 'true' : 'false' ); } );
			choose();
		} );
		choose();
	} );

	/* ---------- Score planner: attempts × accuracy → score, pace and (CAT) percentile ---------- */
	$$( '[data-planner]' ).forEach( function ( box ) {
		var q = +box.getAttribute( 'data-q' ), plus = +box.getAttribute( 'data-plus' ), minus = +box.getAttribute( 'data-minus' ), min = +box.getAttribute( 'data-min' );
		var table = box.hasAttribute( 'data-table' ) ? JSON.parse( box.getAttribute( 'data-table' ) ) : null;
		var att = $( '[data-pl-att]', box ), acc = $( '[data-pl-acc]', box );
		var toPct = function ( score ) {
			for ( var k = 0; k < table.length - 1; k++ ) {
				var hs = table[ k ][ 0 ], hp = table[ k ][ 1 ], ls = table[ k + 1 ][ 0 ], lp = table[ k + 1 ][ 1 ];
				if ( score >= hs ) { return hp; }
				if ( score >= ls ) { return lp + ( ( score - ls ) / ( hs - ls ) ) * ( hp - lp ); }
			}
			return table[ table.length - 1 ][ 1 ];
		};
		var calc = function () {
			var a = +att.value, c = Math.round( a * ( +acc.value ) / 100 ), w = a - c;
			var score = Math.round( ( c * plus - w * minus ) * 100 ) / 100;
			$( '[data-pl-att-out]', box ).textContent = a;
			$( '[data-pl-acc-out]', box ).textContent = acc.value;
			$( '[data-pl-score]', box ).textContent = score;
			$( '[data-pl-time]', box ).textContent = a ? Math.round( ( min * 60 ) / a ) : '—';
			if ( table ) { $( '[data-pl-pct]', box ).textContent = toPct( score ).toFixed( 1 ); }
			var tip = minus === 0 ? 'No negative marking: attempt every question, guess the rest in the last minutes.'
				: ( +acc.value < 60 ? 'Below 60% accuracy, each extra attempt can cost marks. Fewer, surer attempts score more.' : 'Good accuracy. Raising attempts by 5 adds about ' + Math.max( 0, Math.round( 5 * ( ( +acc.value / 100 ) * plus - ( 1 - +acc.value / 100 ) * minus ) ) ) + ' marks.' );
			$( '[data-pl-tip]', box ).textContent = tip;
			[ att, acc ].forEach( function ( r ) { r.style.setProperty( '--fill', ( ( r.value - r.min ) / ( r.max - r.min ) ) * 100 + '%' ); } );
		};
		att.addEventListener( 'input', calc );
		acc.addEventListener( 'input', calc );
		calc();
	} );

	/* ---------- Numbers count up when they scroll into view (200, 150 min …; prices stay as they are) ---------- */
	if ( ! reduceMotion && 'IntersectionObserver' in window ) {
		var cio = new IntersectionObserver( function ( entries ) {
			entries.forEach( function ( en ) {
				if ( ! en.isIntersecting ) { return; }
				cio.unobserve( en.target );
				var el = en.target, txt = el.getAttribute( 'data-count-text' ), m = txt.match( /^(\D*)([\d,]+)(.*)$/ );
				var end = parseInt( m[ 2 ].replace( /,/g, '' ), 10 ), comma = m[ 2 ].indexOf( ',' ) > -1, t0 = null;
				var step = function ( t ) {
					if ( ! t0 ) { t0 = t; }
					var p = Math.min( 1, ( t - t0 ) / 900 ), v = Math.round( end * ( 1 - Math.pow( 1 - p, 3 ) ) );
					el.textContent = m[ 1 ] + ( comma ? v.toLocaleString( 'en-IN' ) : v ) + m[ 3 ];
					if ( p < 1 ) { requestAnimationFrame( step ); } else { el.textContent = txt; }
				};
				requestAnimationFrame( step );
			} );
		}, { threshold: 0.6 } );
		$$( '.de-stat__v, .de-fact__v, .de-qa__facts dd, .de-ts__counts dd' ).forEach( function ( el ) {
			if ( el.children.length ) { return; }
			var txt = el.textContent.trim();
			if ( ! /^\D{0,2}[\d,]{2,}(\s|$|%|\+)/.test( txt ) ) { return; }
			// Prices never count up: a paused tab would leave "₹0" on screen.
			if ( txt.indexOf( '₹' ) > -1 ) { return; }
			el.setAttribute( 'data-count-text', txt );
			cio.observe( el );
		} );
	}

	/* ---------- Reading progress bar ---------- */
	var bar = document.createElement( 'div' );
	bar.className = 'de-progress';
	bar.setAttribute( 'aria-hidden', 'true' );
	document.body.appendChild( bar );
	var onScroll = function () {
		var h = document.documentElement.scrollHeight - window.innerHeight;
		bar.style.transform = 'scaleX(' + ( h > 0 ? Math.min( 1, window.scrollY / h ) : 0 ) + ')';
	};
	window.addEventListener( 'scroll', onScroll, { passive: true } );
	onScroll();

	/* ---------- Scroll reveal: fade up 22px over 650ms. Content is never hidden before this runs. ---------- */
	if ( ! reduceMotion && 'IntersectionObserver' in window ) {
		var io = new IntersectionObserver( function ( entries ) {
			entries.forEach( function ( en ) {
				if ( ! en.isIntersecting ) { return; }
				io.unobserve( en.target );
				if ( en.target.animate ) {
					en.target.animate( [ { opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' } ], { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' } );
				}
			} );
		}, { rootMargin: '0px 0px -5% 0px' } );
		var vh = window.innerHeight;
		$$( '[data-reveal]' ).forEach( function ( el ) {
			// Skip what is already on screen at load, so the first view doesn't flash.
			if ( el.getBoundingClientRect().top < vh * 0.95 ) { return; }
			io.observe( el );
		} );
	}
} )();
