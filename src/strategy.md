title: Strategy: exchange the rule, not the class
sum: The pattern you will use most: put a rule that changes into its own class and hand it in.
words: strategy pattern policy algorithm interchangeable runtime comparator lambda function pricing sorting ranking switch if else open closed most used pattern
code: bad good lambda
---
If you learn only **one** pattern, take this one. A **strategy** is a rule in its own class, behind an interface. The class that needs the rule does not contain it. It gets it from outside, and it can be exchanged like a battery.

> ex: The way to work|You go to work. That does not change. *How* you go can change: by bike when the sun shines, by bus when it rains, by car when you are late. "Go to work" stays the same, the way is a strategy.

## The problem: a rule in the middle of a class
A travel page shows hotels, the best one first. But what is "best"? First it was the price. Then somebody wanted the distance to the beach, then the stars.

::activity One method, one more diamond with every wish
s:start@0,0 | price?:d@1,0 | beach?:d@2,0 | stars?:d@3,0 | and next?:d@4,0
Sort by price@1,1 | Sort by distance@2,1 | Sort by stars@3,1 | error:bad@4,1
s > price?
price? > Sort by price: [yes]
price? > beach?: [no]
beach? > Sort by distance: [yes]
beach? > stars?: [no]
stars? > Sort by stars: [yes]
stars? > and next?: [no]
and next? > error
::

```java
import java.util.*;

record Hotel(String name, int euros, int metres, int stars) { }

class HotelPage {
    List<Hotel> best(List<Hotel> hotels, String mode) {
        List<Hotel> sorted = new ArrayList<>(hotels);
        if (mode.equals("price")) sorted.sort(Comparator.comparingInt(Hotel::euros));
        else if (mode.equals("beach")) sorted.sort(Comparator.comparingInt(Hotel::metres));
        else throw new IllegalArgumentException("unknown mode " + mode);
        return sorted;
    }
}

List<Hotel> hotels = List.of(new Hotel("Sun", 90, 800, 3), new Hotel("Sea", 140, 50, 4));
System.out.println(new HotelPage().best(hotels, "beach").get(0).name());
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Hotel:
    name: str
    euros: int
    metres: int
    stars: int

class HotelPage:
    def best(self, hotels: list[Hotel], mode: str) -> list[Hotel]:
        if mode == "price":
            return sorted(hotels, key=lambda h: h.euros)
        elif mode == "beach":
            return sorted(hotels, key=lambda h: h.metres)
        raise ValueError(f"unknown mode {mode}")

hotels = [Hotel("Sun", 90, 800, 3), Hotel("Sea", 140, 50, 4)]
print(HotelPage().best(hotels, "beach")[0].name)
```
```text
Sea
```

Every new idea opens the page class. To test one rule you need the whole page. And the word `"baech"`, typed wrong, is only noticed when it runs.

## The pattern
Three roles:

- **Context**: the class that needs a rule (`HotelPage`).
- **Strategy**: the interface of the rule (`Ranking`).
- **Concrete strategies**: the rules themselves.

::uml The page knows a ranking, but not which one
HotelPage:hl@0,0 | - ranking: Ranking | + use(r: Ranking) | + best(hotels): List
interface Ranking@1.6,0 | + points(h: Hotel): int
Cheapest@0.6,1 | NearBeach@1.6,1 | BestForMoney:new@2.6,1
HotelPage o--> Ranking
Cheapest ..|> Ranking
NearBeach ..|> Ranking
+ BestForMoney ..|> Ranking
::

```java
import java.util.*;

record Hotel(String name, int euros, int metres, int stars) { }

interface Ranking { int points(Hotel h); }                // more points = better

class Cheapest implements Ranking {
    @Override public int points(Hotel h) { return -h.euros(); }
}
class NearBeach implements Ranking {
    @Override public int points(Hotel h) { return -h.metres(); }
}
class BestForMoney implements Ranking {
    @Override public int points(Hotel h) { return h.stars() * 1000 / h.euros(); }
}

class HotelPage {
    private Ranking ranking;
    HotelPage(Ranking start) { ranking = start; }
    void use(Ranking r) { ranking = r; }                  // exchange while it runs

    List<String> best(List<Hotel> hotels) {
        return hotels.stream()
            .sorted(Comparator.comparingInt(ranking::points).reversed())
            .map(Hotel::name).toList();
    }
}

List<Hotel> hotels = List.of(new Hotel("Sun", 90, 800, 3),
    new Hotel("Sea", 140, 50, 4), new Hotel("Hill", 60, 2500, 3));
HotelPage page = new HotelPage(new Cheapest());
System.out.println(page.best(hotels));
page.use(new NearBeach());
System.out.println(page.best(hotels));
page.use(new BestForMoney());
System.out.println(page.best(hotels));
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

@dataclass(frozen=True)
class Hotel:
    name: str
    euros: int
    metres: int
    stars: int

class Ranking(ABC):
    @abstractmethod
    def points(self, h: Hotel) -> int: ...  # more points = better

class Cheapest(Ranking):
    def points(self, h: Hotel) -> int:
        return -h.euros

class NearBeach(Ranking):
    def points(self, h: Hotel) -> int:
        return -h.metres

class BestForMoney(Ranking):
    def points(self, h: Hotel) -> int:
        return h.stars * 1000 // h.euros

class HotelPage:
    def __init__(self, start: Ranking) -> None:
        self._ranking = start

    def use(self, r: Ranking) -> None:  # exchange while it runs
        self._ranking = r

    def best(self, hotels: list[Hotel]) -> list[str]:
        ranked = sorted(hotels, key=self._ranking.points, reverse=True)
        return [h.name for h in ranked]

def show(names: list[str]) -> None:
    print("[" + ", ".join(names) + "]")

hotels = [Hotel("Sun", 90, 800, 3), Hotel("Sea", 140, 50, 4), Hotel("Hill", 60, 2500, 3)]
page = HotelPage(Cheapest())
show(page.best(hotels))
page.use(NearBeach())
show(page.best(hotels))
page.use(BestForMoney())
show(page.best(hotels))
```
```text
[Hill, Sun, Sea]
[Sea, Sun, Hill]
[Hill, Sun, Sea]
```

::tables The points that the three rules give (more is better)
[points] hotel, Cheapest, NearBeach, BestForMoney
Sun, -90, -800, 33
Sea, -140, -50, 28
Hill, -60, -2500, 50
::

::useq The page asks the rule, the rule does not know the page
Anna:actor | page: HotelPage | r: NearBeach
0>1: use(NearBeach)
1-->0: ok
0>1: best(hotels)
loop [each hotel]
1>2: points(hotel)
2-->1: a number
end
1>1: sort by points
1-->0: Sea, Sun, Hill
::

## What did we win?
::stack Before and after
cols: Wish | Before | With strategy
{good} A new ranking | Open `HotelPage` | Write one small class
{eth} Test one rule | Build the page, choose a mode | `new Cheapest().points(hotel)`
{tcp} Change while it runs | Another word in a text | `page.use(...)`
{warm} Mistake in the name | An error at night | The compiler says no
::

## Small rules can be functions
If the interface has one method, a whole class is often too much. Hand in a function:

```java
import java.util.*;
import java.util.function.*;

record Seat(String row, int cents) { }

class SeatPicker {
    Seat pick(List<Seat> seats, ToIntFunction<Seat> rule) {
        return Collections.max(seats, Comparator.comparingInt(rule));
    }
}

List<Seat> seats = List.of(new Seat("front", 900), new Seat("middle", 1200));
SeatPicker picker = new SeatPicker();
System.out.println(picker.pick(seats, s -> -s.cents()).row());
System.out.println(picker.pick(seats, s -> s.row().equals("middle") ? 1 : 0).row());
```
```python
from collections.abc import Callable
from dataclasses import dataclass

@dataclass(frozen=True)
class Seat:
    row: str
    cents: int

class SeatPicker:
    def pick(self, seats: list[Seat], rule: Callable[[Seat], int]) -> Seat:
        return max(seats, key=rule)

seats = [Seat("front", 900), Seat("middle", 1200)]
print(SeatPicker().pick(seats, lambda s: -s.cents).row)
print(SeatPicker().pick(seats, lambda s: 1 if s.row == "middle" else 0).row)
```
```text
front
middle
```

Take a class when the rule has a **name**, its **own data** (such as a price table) or more than three lines.

## Who chooses?
Somewhere the choice must be made: by the user's click, by a setting, by a [factory](factory-method.html). The important point: it is made **once and outside**. The context never asks "which one are you?".

::flow The choice is made at the door
Anna clicks "beach":c@0,0
choose the rule:hl@1.4,0
HotelPage:s@2.8,0
NearBeach:ok@1.4,1
Anna clicks "beach" > choose the rule
choose the rule > NearBeach: creates
choose the rule > HotelPage: use(...)
::

## Strategy or something similar?
- [State](state.html) has the same drawing. But a state **changes itself**, and the states know each other. Strategies do not know each other.
- [Template method](template-method.html) also changes one step, but with inheritance. Strategy uses composition, so it can change while the program runs.
- [Decorator](decorator.html) changes the skin of an object, strategy changes its inside.

## Strategy in design questions
This pattern fits into nearly every question. Look for the word "how":

::tables How is it done? That is the strategy
[questions] design question, the rule that changes
Parking lot, how the fee is calculated
Elevator, how the next lift is chosen
Splitwise, how a bill is divided
Ride hailing, how a driver is found
Rate limiter, how the calls are counted
Tic tac toe, how the computer chooses a move
::

> tip: Say it in one breath|"Prices will change, so the fee is a `FeeRule` interface and the parking lot gets one in its constructor. Tomorrow you can give me a weekend rule, and I add one class." Problem, solution, benefit.

## The official words
| They say | It means |
| **Algorithm** | A fixed way to calculate something. Each strategy holds one |
| **Policy** | Another name for this pattern |
| **Interchangeable** | One rule can be taken out and another put in |
| **At runtime** | While the program runs, not when it is written |
| **Open-closed principle** | A new rule is a new class, old classes stay closed |

!! A strategy is a rule behind an interface that is handed in from outside.
!! A new rule is a new class. The class that uses the rule stays closed.
!! For very small rules a function is enough.

?? What are the three roles in the strategy pattern?
The context that needs a rule, the interface of the rule, and the concrete rules.
?? A new ranking "quiet hotels" is wanted. What do you write?
One new class that implements `Ranking`. The page does not change.
?? When is a function enough and when do you write a class?
A function is enough for a short rule without data. A class is better when the rule has a name, its own data or many lines.
?? How is strategy different from state?
A strategy is chosen from outside and the strategies do not know each other. A state changes itself to another state.
?? Name two design questions where you would use a strategy, and for what.
For example the parking lot for the fee, and Splitwise for the way a bill is divided.
