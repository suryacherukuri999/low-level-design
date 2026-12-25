title: MVC: the rules, the picture, the buttons
sum: Model, view, controller: three jobs, three places. Why a score board and a phone can show the same match.
words: mvc model view controller separation presentation logic ui web framework observer mvp mvvm thin controller request route
code: match match
---
Every program with a screen has three jobs: it **knows** something, it **shows** something, and it **reacts** to somebody. MVC gives each job a place of its own: **Model**, **View**, **Controller**.

> ex: A restaurant|The kitchen cooks and knows all recipes: the model. The plate is what the guest sees: the view. The waiter takes the wish of the guest and carries it to the kitchen: the controller. The kitchen never runs through the dining room, and the waiter does not cook.

## The problem: all in one
A table tennis club wants a score board. The first version is one method: a button is pressed, the points are counted, the rule is checked, the text is printed.

::note One method, three jobs
if (key == 'a') pointsA++; || reacting to a person
if (pointsA >= 11 && pointsA - pointsB >= 2) ... || a rule of table tennis
System.out.println("[ " + pointsA + " : " + pointsB + " ]"); || showing it
::

Then the club wants the score on phones too. The rule "11 points and 2 ahead" sits between a key and a print line. So somebody copies it. Later the rule changes, and one of the copies is forgotten.

## Three parts
::uml The model knows nobody by name
Buttons:new@0,0 | + press(key: char)
Match:hl@1.6,0 | - a: int | - b: int | + point(player) | + winner() | + onChange(listener)
interface Listener@1.6,1.1 | + show(m: Match)
BigBoard@0.9,2 | + show(m: Match)
PhoneLine@2.3,2 | + show(m: Match)
Buttons --> Match: changes
Match o--> 0..* Listener: tells
BigBoard ..|> Listener
PhoneLine ..|> Listener
::

- **Model** (`Match`): the data and the rules. It would also work without any screen.
- **View** (`BigBoard`, `PhoneLine`): turns the model into something to look at. It never decides anything.
- **Controller** (`Buttons`): translates "key a was pressed" into "a point for player A".

```java
import java.util.*;

interface Listener { void show(Match m); }

class Match {                                             // MODEL: data and rules
    private int a = 0, b = 0;
    private final List<Listener> listeners = new ArrayList<>();

    void onChange(Listener l) { listeners.add(l); }
    void point(char player) {
        if (winner() != '-') return;                      // the match is over
        if (player == 'A') a++; else b++;
        for (Listener l : listeners) l.show(this);
    }
    char winner() {                                       // 11 points and 2 ahead
        if (Math.max(a, b) < 11 || Math.abs(a - b) < 2) return '-';
        return a > b ? 'A' : 'B';
    }
    int a() { return a; }
    int b() { return b; }
}

class BigBoard implements Listener {                      // VIEW 1
    @Override public void show(Match m) {
        System.out.println("[ " + m.a() + " : " + m.b() + " ]");
    }
}
class PhoneLine implements Listener {                     // VIEW 2, same model
    @Override public void show(Match m) {
        if (m.winner() != '-') System.out.println("phone: player " + m.winner() + " wins!");
    }
}

class Buttons {                                           // CONTROLLER
    private final Match match;
    Buttons(Match match) { this.match = match; }
    void press(char key) {
        switch (key) {
            case 'a' -> match.point('A');
            case 'b' -> match.point('B');
            default -> System.out.println("unknown key: " + key);
        }
    }
}
```
```python
from collections.abc import Callable

class Match:  # MODEL: data and rules
    def __init__(self) -> None:
        self.a = 0
        self.b = 0
        self._listeners: list[Callable[["Match"], None]] = []

    def on_change(self, listener: Callable[["Match"], None]) -> None:
        self._listeners.append(listener)

    def point(self, player: str) -> None:
        if self.winner() != "-":
            return  # the match is over
        if player == "A":
            self.a += 1
        else:
            self.b += 1
        for listener in self._listeners:
            listener(self)

    def winner(self) -> str:  # 11 points and 2 ahead
        if max(self.a, self.b) < 11 or abs(self.a - self.b) < 2:
            return "-"
        return "A" if self.a > self.b else "B"

def big_board(m: Match) -> None:  # VIEW 1
    print(f"[ {m.a} : {m.b} ]")

def phone_line(m: Match) -> None:  # VIEW 2, same model
    if m.winner() != "-":
        print(f"phone: player {m.winner()} wins!")

class Buttons:  # CONTROLLER
    def __init__(self, match: Match) -> None:
        self._match = match

    def press(self, key: str) -> None:
        if key == "a":
            self._match.point("A")
        elif key == "b":
            self._match.point("B")
        else:
            print(f"unknown key: {key}")
```

The demo plays quickly to 10 : 10 without a board, then puts the two views on. So you see the interesting end.

```java
Match match = new Match();
Buttons buttons = new Buttons(match);
for (int i = 0; i < 10; i++) { buttons.press('a'); buttons.press('b'); }

match.onChange(new BigBoard());
match.onChange(new PhoneLine());
for (char key : "axbaaa".toCharArray()) buttons.press(key);
```
```python
match = Match()
buttons = Buttons(match)
for _ in range(10):
    buttons.press("a")
    buttons.press("b")

match.on_change(big_board)
match.on_change(phone_line)
for key in "axbaaa":
    buttons.press(key)
```
```text
[ 11 : 10 ]
unknown key: x
[ 11 : 11 ]
[ 12 : 11 ]
[ 13 : 11 ]
phone: player A wins!
```

At 11 : 10 nobody has won, because two points of distance are needed. The last key `a` does nothing: the match was over. Both rules stand in the **model** only.

::useq One key, two pictures
Anna:actor | c: Buttons | m: Match | board: BigBoard | phone: PhoneLine
0>1: press(a)
1>2: point(A)
2>2: a = 13
2>3: show(m)
3-->2: drawn
2>4: show(m)
4-->2: "A wins!"
2-->1: done
1-->0: done
::

::cells The rule in the model, tried with five scores
row A: 11, 11, 12, 10, 14
row B: 9, 10, 10, 5, 12
row over?: yes:ok, no:hot, yes:ok, no:hot, yes:ok
note: At least 11 points, and at least 2 more than the other player
::

The model tells its views with a list of listeners. You know this: it is the [observer](observer.html) pattern.

## Which line belongs where?
::stack The question for every line
cols: ask yourself | it belongs in | example
{hot} Is it still true without a screen? | model | "11 points and 2 ahead"
{tcp} Is it about how it looks? | view | brackets, colours, language
{good} Is it about what somebody did? | controller | key `a`, a click, a web address
::

::flow Test the rule without any screen
Test:c@0,0.5 | Match:hl@1.3,0.5 | BigBoard:x@2.7,0 | PhoneLine:x@2.7,1
Test > Match: point(A) 11 times
Match ~> BigBoard: not needed
Match ~> PhoneLine: not needed
::

## MVC on the web
Web frameworks such as Spring (Java) and Django (Python) use the same idea, but each request goes through it once.

::flow One web request
Browser:c@0,0.6 | Controller:s@1.4,0.6 | Model:hl@2.9,0 | View:s@2.9,1.2
Browser > Controller: 1. GET /match/7
Controller > Model: 2. load match 7
Controller > View: 3. make a page from it
View ~> Browser: 4. HTML
::

Names differ a little: in Django the controller is called *view* and the view is called *template*. Do not be confused, the jobs are the same. For a phone app, the "view" is often only JSON, and the app draws the picture itself.

> warn: The fat controller|The most common mistake: rules move into the controller, because it is so easy to write them there. Then the phone app, which has another controller, needs them again. A controller method should have about five lines: read the wish, call the model, choose the view.

## In design questions
A chess game: the board and the rules are the model, the console output is a view, reading "e2 e4" is the controller. In an interview, build the **model** first and best. Then add one small view that prints. Say that a real screen could be put on without touching the rules.

> tip: A sentence that shows order|"My `Game` class prints nothing. It returns the result, and the console class prints it. So the same game can run behind a web page."

## The official words
| They say | It means |
| **Presentation logic** | Everything about how it looks: the job of the view |
| **Business logic, domain logic** | The rules: the job of the model |
| **Separation of concerns** | The principle behind MVC: each job has its own place |
| **Thin controller** | The opposite of a fat one: it only passes the wish on |
| **MVP, MVVM** | Relatives of MVC, common in phone apps |
| **Route** | A web address that leads to one method of a controller |

!! Model: data and rules. View: how it looks. Controller: what somebody did.
!! The model knows neither views nor controllers by name.
!! Several views can show one model. Rules in a view or controller are a mistake.

?? Where does the rule "11 points and 2 ahead" belong, and why?
In the model. It is true without any screen, and all views need the same answer.
?? How does a view learn that something changed?
The model tells its listeners. On the web, the controller asks the model and hands the result to the view.
?? What should a controller do?
Translate a wish (key, click, web address) into a call of the model, and choose what is shown.
?? What is a fat controller?
A controller that contains rules. Another screen would then need a copy of them.
?? Why is it good that the model prints nothing?
It can be tested without a screen, and the same model works for console, phone and web.
