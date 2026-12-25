title: Composition: the whole owns its parts
sum: The line with the filled diamond: parts that are made by the whole, belong to it alone and end together with it.
words: composition composition vs aggregation has-a owns part-of filled diamond black diamond lifecycle ownership aggregate root whole strong ownership cascade delete
code: rec rec rec
---
**Composition** is the strongest connection between two objects. The whole **makes** its parts, **owns** them alone, and when the whole goes, the parts go too.

> ex: A recipe and its steps|A pancake recipe has five steps. "Step 3: turn it over" makes no sense without the recipe. If you throw the recipe away, step 3 is gone. But the flour in your kitchen stays, because the recipe only *mentions* flour.

This one example shows both diamonds:

::uml Filled diamond: owns. Empty diamond: only has
Recipe:hl@1,0 | - title: String | - steps: List | - ingredients: List | + addStep(text) | + copy(): Recipe
Step@0,1 | - number: int | - text: String
Ingredient@2,1 | - name: String
Recipe *-- 1..* Step: is made of
Recipe o-- * Ingredient: uses
::

## Three rules of a real composition
::stack How you recognise it
cols: Rule | In our example
{good} 1. The whole creates the part | You call `recipe.addStep("mix")`. The recipe builds the `Step` object itself
{good} 2. The part belongs to exactly one whole | Step 3 of the pancakes can never be a step of the soup
{good} 3. The part ends with the whole | Delete the recipe, and its steps are deleted
::

## The problem without it
What happens if the parts are made outside and handed in, as in an [aggregation](aggregation.html)? Then somebody else holds a step in their hand and can change it. Or the same step is put into two recipes, and one change ruins both. Or a step gets number 7 in a recipe with three steps.

::flow Parts from outside: who is responsible?
Program A:c@0,0 | Step "bake":hl@1,0.5 | Pancakes:s@2,0
Program B:c@0,1 | Soup:s@2,1
Program A > Step "bake": creates it
Program B => Step "bake": changes it to "fry"
Step "bake" > Pancakes
Step "bake" > Soup: also in here!
::

## The code: only the recipe can make steps
```java
import java.util.*;

record Step(int number, String text) {}

class Recipe {
    private final String title;
    private final List<Step> steps = new ArrayList<>();

    Recipe(String title, String firstStep) {
        this.title = title;
        addStep(firstStep);                       // a recipe always has one step
    }

    void addStep(String text) {
        if (text.isBlank()) throw new IllegalArgumentException("say what to do");
        steps.add(new Step(steps.size() + 1, text));   // made here, numbered here
    }

    void removeStep(int number) {
        if (steps.size() == 1) throw new IllegalStateException("one step must stay");
        steps.remove(number - 1);
        for (int i = 0; i < steps.size(); i++)
            steps.set(i, new Step(i + 1, steps.get(i).text()));
    }

    List<Step> steps() { return List.copyOf(steps); }
    String title() { return title; }
}
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Step:
    number: int
    text: str

class Recipe:
    def __init__(self, title: str, first_step: str) -> None:
        self.title = title
        self._steps: list[Step] = []
        self.add_step(first_step)                 # a recipe always has one step

    def add_step(self, text: str) -> None:
        if not text.strip():
            raise ValueError("say what to do")
        self._steps.append(Step(len(self._steps) + 1, text))   # made and numbered here

    def remove_step(self, number: int) -> None:
        if len(self._steps) == 1:
            raise RuntimeError("one step must stay")
        del self._steps[number - 1]
        self._steps = [Step(i + 1, s.text) for i, s in enumerate(self._steps)]

    def steps(self) -> tuple[Step, ...]:
        return tuple(self._steps)
```

```java
Recipe pancakes = new Recipe("Pancakes", "mix flour, milk and eggs");
pancakes.addStep("wait ten minutes");
pancakes.addStep("bake in a hot pan");
pancakes.removeStep(2);
for (Step s : pancakes.steps()) System.out.println(s.number() + ". " + s.text());
```
```python
pancakes = Recipe("Pancakes", "mix flour, milk and eggs")
pancakes.add_step("wait ten minutes")
pancakes.add_step("bake in a hot pan")
pancakes.remove_step(2)
for s in pancakes.steps():
    print(f"{s.number}. {s.text}")
```
```text
1. mix flour, milk and eggs
2. bake in a hot pan
```

The numbers are always right, because only the recipe gives them. And there is always at least one step. The whole guards the rules of its parts. This is [encapsulation](encapsulation.html) for a small group of objects.

::useq The caller never touches a Step object while building
You:actor | pancakes: Recipe | s3: Step
0>1: addStep("bake in a hot pan")
1>1: is the text empty?
new 1>2: create(3, "bake ...")
1-->0: done
0>1: steps()
1-->0: a list that cannot be changed
::

## What about the end?
::lanes The steps live exactly as long as their recipe
x: Monday, Tuesday, Wednesday, Thursday, Friday
lane Recipe :: 1-3 Pancakes:cool
lane Its steps :: 1-3 step 1, step 2, step 3:cool
lane Flour :: 0-4 in the kitchen all week:ok
mark 3: recipe thrown away
::

In Java and Python you do not delete objects by hand. When nobody knows the recipe any more, nobody knows its steps either, and the garbage collector removes them all. In a **database** you must say it: "if the recipe is deleted, delete its steps too". This is called *cascade delete*.

::tables The same ownership in a database
[recipes] id, title
1, Pancakes
2, Tomato soup
op delete recipe 1: its steps go with it
[steps] recipe_id, number, text
1, 1, mix !hot
1, 2, bake !hot
2, 1, cut the tomatoes
::

And if you **copy** a recipe, copy its steps as well. Two recipes must never share a step.

```java
class Recipes {
    static Recipe copy(Recipe old, String newTitle) {
        List<Step> steps = old.steps();
        Recipe fresh = new Recipe(newTitle, steps.get(0).text());
        for (Step s : steps.subList(1, steps.size())) fresh.addStep(s.text());
        return fresh;
    }
}

Recipe sweet = Recipes.copy(pancakes, "Sweet pancakes");
sweet.addStep("add sugar");
System.out.println(pancakes.steps().size() + " and " + sweet.steps().size());
```
```python
def copy(old: Recipe, new_title: str) -> Recipe:
    first, *others = old.steps()
    fresh = Recipe(new_title, first.text)
    for s in others:
        fresh.add_step(s.text)
    return fresh

sweet = copy(pancakes, "Sweet pancakes")
sweet.add_step("add sugar")
print(f"{len(pancakes.steps())} and {len(sweet.steps())}")
```
```text
2 and 3
```

## Practise with well-known pairs
::stack Owned or only used?
cols: Whole and part | Composition? | Why
{good} Order and its lines | Yes | A line "2 × shoes" exists only in this order
{good} Chess board and squares | Yes | The board makes its 64 squares
{good} Building and floors | Yes | No floor without a building
{hot} Order and product | No | The product stays in the shop
{hot} Parking lot and cars | No | The car drives away and lives on
{warm} Car and engine | It depends | For the driver: yes. For a garage that swaps engines: no
::

The last line is important. There is no eternal truth about cars. **The answer depends on what your program does.** In the interview, say your assumption aloud: "In our system an engine never leaves its car, so I treat it as owned."

> note: Same word, second meaning|You will also hear "*composition* over inheritance". There it means: build a class out of helpers instead of inheriting. That is a more general idea, see [Building from parts](composition-over-inheritance.html).

> tip: Three questions, then you know|Who makes it? Can it be shared? Does it survive? If the answers are "the whole, no, no", it is composition.

## The official words
| They say | It means |
| **Strong ownership** | The part belongs to one whole and ends with it |
| **Lifecycle** | The time from making an object to its end. Here both have the same |
| **Aggregate root** | The one object through which all parts are changed: the recipe |
| **Deep copy** | A copy that copies the parts too, like `copy()` of the recipe |
| **Black diamond** | Another name for the filled diamond |

!! In a composition the whole creates the part, owns it alone, and takes it along when it ends.
!! I let the order create its own lines, so the numbers and the sum are always right.
!! Whether a car owns its engine depends on the system. I say my assumption aloud and go on.

?? Which sign does composition have in a class diagram?
A filled diamond at the end of the whole.
?? How do you see composition in code?
The whole creates the part itself, keeps it private and hands out only copies or read-only views.
?? Can a part belong to two wholes at the same time?
No. That is the main difference from aggregation, where members can be shared.
?? What must happen in the database when the whole is deleted?
Its parts must be deleted too, for example with a cascade rule.
?? Order and product, order and order line: which one is composition?
Order and order line. The product exists without the order.
