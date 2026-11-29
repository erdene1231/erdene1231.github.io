"""Navigate visible Graph Studio disclosure controls in browser regressions."""

def expand(scope, selector):
    group=scope.locator(selector)
    if group.get_attribute('open') is None:
        group.locator(':scope > summary').click()


def layout(scope):
    expand(scope,'.gs-layout-menu')


def advanced(scope,kind):
    expand(scope,f'details[data-properties="{kind}"]')


def inspector(scope):
    if not scope.locator('.gs-inspector').is_visible():
        scope.locator('.gs-inspector-toggle').click()


def board(scope):
    inspector(scope)
    control=scope.locator('.gs-board-options')
    if control.is_visible():
        control.click()
