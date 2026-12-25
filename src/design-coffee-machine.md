title: Design a coffee machine
sum: Drinks are recipes, extras are small additions, and the shelf gives all ingredients or none. New drinks need no new code.
words: coffee machine beverage recipe ingredients extras decorator all or nothing atomic refill low stock observer two outlets low level design
code: coffee coffee
---
The machine in the office kitchen makes espresso, cappuccino and cocoa. People want extras, ingredients run out, and two cups can be filled at the same time. Money and buttons work as in the [vending machine](design-vending-machine.html), so here we look at what is new: **recipes and ingredients**.

> ex: Recipe cards and a shelf|A good cook has a box of cards. Each card says what is needed and what to do. For a new cake you write a new card, you do not hire a new cook. And before the cook breaks the first egg, they look on the shelf: is **everything** there? Half a cake helps nobody.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Which drinks? | "Espresso, cappuccino, cocoa. The office changes them often." | a drink is data, not a class
{hot} Extras? | "More milk, stronger, sugar. Several at once." | an order is a recipe plus extras
{hot} Something is missing? | "Say what, and do not start." | check all, then take all
{tcp} Two cups at once? | "Yes, two outlets, one shelf." | checking and taking in one step
{good} Who fills it up? | "The office. It wants a message when something runs low." | a listener
{warm} Payment? | "Take it as done." | leave out, name the price
::

## Name
::stack Three recipe cards
cols: drink | cents | needs | steps
{tcp} espresso | 120 | 30 water, 8 beans | grind, press
{tcp} cappuccino | 200 | 30 water, 8 beans, 120 milk | grind, press, foam milk
{tcp} cocoa | 180 | 200 milk, 20 cocoa | warm milk, stir
::

Do these drinks **behave** differently? No. The machine always does the same: take the ingredients, do the steps. So there is one class `Recipe` with three objects, and no `class Cappuccino`.

And the extras? The textbook answer is the [Decorator](decorator.html) pattern: wrap the drink in "with milk". It is good to know both ways:

::uml Extras: wrap an object, or add two cards?
interface Drink:dim@0,0 | + cents(): int | + needs(): Map
Espresso:dim@0,1.3
WithMilk:dim@1.4,1.3 | - inner: Drink
Espresso ..|> Drink
WithMilk ..|> Drink
WithMilk o--> 1 Drink
record Recipe:ok@3,0 | + cents, needs, steps | + with(extra): Recipe
record Extra:ok@3,1.3 | + cents, needs
Recipe ..> Extra: adds
::

A decorator is right when an extra **changes what happens**. Here an extra only adds cents and grams. Adding two cards is simpler: `cappuccino.with(milk).with(strong)` gives a new card. Say this in the interview, it shows that you do not use a pattern only because you know it.

## Draw
::uml The whole machine
CoffeeMachine:hl@0,0.3 | - menu: Map | - shelf: Shelf | + make(drink, extras): String
record Recipe@1.9,0 | + name: String | + cents: int | + needs: Map | + steps: List | + with(extra): Recipe
record Extra@3.6,0 | + name: String | + cents: int | + needs: Map
Shelf:new@0,1.9 | - stock: Map | + fill(ingredient, n) | + take(needs): missing
interface LowAlarm:new@1.9,1.9 | + low(ingredient)
enum Ingredient@3.6,1.9 | WATER | BEANS | MILK | COCOA | SUGAR
CoffeeMachine *--> 1..* Recipe: menu
Recipe ..> Extra
CoffeeMachine *--> 1 Shelf
Shelf --> LowAlarm: tells
Recipe --> 1..* Ingredient: needs
::

::useq A cappuccino with extra milk
Anna:actor | m: CoffeeMachine | r: Recipe | s: Shelf
0>1: make("cappuccino", milk)
1>2: with(milk)
2-->1: new card: 170 milk, 230 cents
1>3: take(30 water, 8 beans, 170 milk)
3>3: all there? take all
3-->1: nothing is missing
1>1: grind, press, foam milk
1-->0: cappuccino + milk, 230 cents
::

## Write
```java
import java.util.*;
import java.util.function.Consumer;

enum Ingredient { WATER, BEANS, MILK, COCOA, SUGAR }

record Extra(String name, int cents, Map<Ingredient, Integer> needs) { }

record Recipe(String name, int cents, Map<Ingredient, Integer> needs, List<String> steps) {
    Recipe with(Extra x) {
        Map<Ingredient, Integer> sum = new EnumMap<>(needs);
        x.needs().forEach((i, n) -> sum.merge(i, n, Integer::sum));
        return new Recipe(name + " + " + x.name(), cents + x.cents(), sum, steps);
    }
}

class Shelf {
    private static final int LOW = 50;
    private final Map<Ingredient, Integer> stock = new EnumMap<>(Ingredient.class);
    private final Consumer<Ingredient> alarm;
    Shelf(Consumer<Ingredient> alarm) { this.alarm = alarm; }

    synchronized void fill(Ingredient i, int n) { stock.merge(i, n, Integer::sum); }

    /** All or nothing. The answer is what is missing, empty means: taken. */
    List<Ingredient> take(Map<Ingredient, Integer> needs) {
        List<Ingredient> low = new ArrayList<>();
        synchronized (this) {
            List<Ingredient> missing = needs.keySet().stream().sorted()
                .filter(i -> stock.getOrDefault(i, 0) < needs.get(i)).toList();
            if (!missing.isEmpty()) return missing;
            needs.forEach((i, n) -> {
                if (stock.merge(i, -n, Integer::sum) < LOW) low.add(i);
            });
        }
        low.forEach(alarm);                               // outside the lock
        return List.of();
    }
}

class CoffeeMachine {
    private final Map<String, Recipe> menu = new HashMap<>();
    private final Shelf shelf;
    CoffeeMachine(Shelf shelf, List<Recipe> recipes) {
        this.shelf = shelf;
        for (Recipe r : recipes) menu.put(r.name(), r);
    }
    String make(String drink, Extra... extras) {
        Recipe r = menu.get(drink);
        if (r == null) return "no " + drink + " here";
        for (Extra x : extras) r = r.with(x);
        List<Ingredient> missing = shelf.take(r.needs());
        if (!missing.isEmpty()) return "sorry, not enough " + missing;
        return String.join(", ", r.steps()) + ": " + r.name() + ", " + r.cents() + " cents";
    }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum
from threading import Lock, Thread

class Ingredient(Enum):
    WATER = 1
    BEANS = 2
    MILK = 3
    COCOA = 4
    SUGAR = 5

Needs = dict[Ingredient, int]

@dataclass(frozen=True)
class Extra:
    name: str
    cents: int
    needs: Needs

@dataclass(frozen=True)
class Recipe:
    name: str
    cents: int
    needs: Needs
    steps: list[str]

    def with_extra(self, x: Extra) -> "Recipe":
        total = dict(self.needs)
        for i, n in x.needs.items():
            total[i] = total.get(i, 0) + n
        return Recipe(f"{self.name} + {x.name}", self.cents + x.cents, total, self.steps)

class Shelf:
    LOW = 50

    def __init__(self, alarm: Callable[[Ingredient], None]) -> None:
        self._stock: Needs = {}
        self._alarm = alarm
        self._lock = Lock()

    def fill(self, i: Ingredient, n: int) -> None:
        with self._lock:
            self._stock[i] = self._stock.get(i, 0) + n

    def take(self, needs: Needs) -> list[Ingredient]:
        """All or nothing. The answer is what is missing, empty means: taken."""
        with self._lock:
            missing = [i for i, n in needs.items() if self._stock.get(i, 0) < n]
            if missing:
                return missing
            for i, n in needs.items():
                self._stock[i] -= n
            low = [i for i in needs if self._stock[i] < self.LOW]
        for i in low:  # outside the lock
            self._alarm(i)
        return []

class CoffeeMachine:
    def __init__(self, shelf: Shelf, recipes: list[Recipe]) -> None:
        self._shelf = shelf
        self._menu = {r.name: r for r in recipes}

    def make(self, drink: str, *extras: Extra) -> str:
        r = self._menu.get(drink)
        if r is None:
            return f"no {drink} here"
        for x in extras:
            r = r.with_extra(x)
        missing = self._shelf.take(r.needs)
        if missing:
            return f"sorry, not enough [{', '.join(i.name for i in missing)}]"
        return f"{', '.join(r.steps)}: {r.name}, {r.cents} cents"
```

The demo ends with two people at two outlets, and milk for only one cappuccino.

```java
Ingredient W = Ingredient.WATER, B = Ingredient.BEANS, M = Ingredient.MILK;
Shelf shelf = new Shelf(i -> System.out.println("  [office] " + i + " is low"));
shelf.fill(W, 1000);
shelf.fill(B, 200);
shelf.fill(M, 400);
shelf.fill(Ingredient.COCOA, 90);
CoffeeMachine m = new CoffeeMachine(shelf, List.of(
    new Recipe("espresso", 120, Map.of(W, 30, B, 8), List.of("grind", "press")),
    new Recipe("cappuccino", 200, Map.of(W, 30, B, 8, M, 120),
        List.of("grind", "press", "foam milk")),
    new Recipe("cocoa", 180, Map.of(M, 200, Ingredient.COCOA, 20),
        List.of("warm milk", "stir"))));
Extra milk = new Extra("milk", 30, Map.of(M, 50));
Extra strong = new Extra("strong", 40, Map.of(B, 4));

System.out.println(m.make("espresso"));
System.out.println(m.make("cappuccino", milk, strong));
System.out.println(m.make("cocoa"));
System.out.println(m.make("cocoa"));
System.out.println(m.make("tea"));

shelf.fill(M, 120);                                       // now 150: enough for one
List<String> answers = Collections.synchronizedList(new ArrayList<>());
Thread anna = new Thread(() -> answers.add(m.make("cappuccino")));
Thread ben = new Thread(() -> answers.add(m.make("cappuccino")));
anna.start(); ben.start();
anna.join(); ben.join();
long cups = answers.stream().filter(a -> a.startsWith("grind")).count();
System.out.println("two people, " + cups + " cup");
```
```python
W, B, M = Ingredient.WATER, Ingredient.BEANS, Ingredient.MILK
shelf = Shelf(lambda i: print(f"  [office] {i.name} is low"))
shelf.fill(W, 1000)
shelf.fill(B, 200)
shelf.fill(M, 400)
shelf.fill(Ingredient.COCOA, 90)
m = CoffeeMachine(shelf, [
    Recipe("espresso", 120, {W: 30, B: 8}, ["grind", "press"]),
    Recipe("cappuccino", 200, {W: 30, B: 8, M: 120}, ["grind", "press", "foam milk"]),
    Recipe("cocoa", 180, {M: 200, Ingredient.COCOA: 20}, ["warm milk", "stir"]),
])
milk, strong = Extra("milk", 30, {M: 50}), Extra("strong", 40, {B: 4})

print(m.make("espresso"))
print(m.make("cappuccino", milk, strong))
print(m.make("cocoa"))
print(m.make("cocoa"))
print(m.make("tea"))

shelf.fill(M, 120)  # now 150: enough for one
answers: list[str] = []
people = [Thread(target=lambda: answers.append(m.make("cappuccino"))) for _ in range(2)]
for p in people:
    p.start()
for p in people:
    p.join()
print(f"two people, {sum(a.startswith('grind') for a in answers)} cup")
```
```text
grind, press: espresso, 120 cents
grind, press, foam milk: cappuccino + milk + strong, 270 cents
  [office] MILK is low
warm milk, stir: cocoa, 180 cents
sorry, not enough [MILK]
no tea here
  [office] MILK is low
two people, 1 cup
```

## Why "all or nothing"?
Imagine the shelf gives ingredients one by one. Two cups are made at once, and there is milk for one:

::lanes One by one: both start, one is lost
x: 0, 1, 2, 3
lane Cup 1 :: 0-1 water, beans:ok; 1-2 milk:ok; 2-3 done:ok
lane Cup 2 :: 0-1 water, beans:warm; 1-2 no milk!:hot; 2-3 half a drink:hot
::

::lanes All or nothing: the second one hears it at once
x: 0, 1, 2, 3
lane Cup 1 :: 0-1 take all:ok; 1-3 grind, press, foam:ok
lane Cup 2 :: 1-2 take all? no:hot
mark 1: shelf lock is free again
::

`take` looks at **all** needs first and only then takes, and both under one lock. The lock is held for a moment, not while the milk is foaming. So two cups can still be made at the same time.

## Change
::stack What else the interviewer may ask
cols: new wish | what changes
{good} A new drink | a new card on the menu, no code
{tcp} Some drinks need special steps | a step becomes an object with `run()`, a recipe is a list of steps
{tcp} Buttons, coins, "please wait" | the states of the [vending machine](design-vending-machine.html) around `make`
{tcp} Hide drinks that are not possible now | ask the shelf `canTake(needs)` for each card. It is only a hint, `take` still decides
{warm} The machine must be cleaned after 50 cups | a listener that counts cups, and a state "cleaning"
::

## How to say it
> "All drinks behave the same, so a drink is a recipe object: price, needs, steps. An extra is a small card that is added to it. The shelf checks all ingredients and takes them in one step under its lock, or it says what is missing. When something runs low, a listener tells the office. New drinks are data."

## The official words
| They say | It means |
| **Inventory** | The shelf with the stock of all ingredients |
| **Atomic** | Checking and taking are one step, all or nothing |
| **Observer pattern** | The office hears when something runs low |
| **Class explosion** | One class for each mix of drink and extras |
| **Threshold** | The amount from which on the alarm rings |
| **Data-driven design** | A new drink is new data, not new code |

!! Same behaviour, other numbers: make objects, not classes.
!! Take all ingredients or none, in one step under one lock.
!! A decorator is for extras that change behaviour. For adding numbers, add numbers.

?? Why is there no class Cappuccino?
Cappuccino does nothing that espresso does not do. Only its needs, steps and price are different, and that is data.
?? When would you use a decorator for extras?
When an extra changes what happens, for example another way of making the drink. If it only adds milk and cents, adding is simpler.
?? What does "all or nothing" protect from?
From a drink that has begun and cannot be finished, because the last ingredient is missing.
?? Why may two cups still be made at the same time?
The lock is held only while the ingredients are taken, not while the machine grinds and foams.
?? The menu shows only drinks that are possible. Is the check in take still needed?
Yes. Between showing and pressing, another person may take the last milk. Only take decides.
