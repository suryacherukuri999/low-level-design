title: Separation of concerns
sum: How to cut a big mixed method into parts that each care about one thing: getting data, deciding, showing.
words: separation of concerns soc layers presentation business logic data access mixing responsibilities modules ui service repository cross-cutting dijkstra split god class
code: mixed good good
---
A **concern** is one thing your program has to care about: getting data, making a decision, showing a result, storing something. **Separation of concerns** means: each concern gets its own place, and the places touch each other only at a few clear points. The name comes from the computer scientist Edsger Dijkstra (1974).

> ex: A restaurant|The waiter talks to guests, the cook cooks, the cashier takes the money. If the menu changes, only the cook learns something new. Imagine one person who runs with a hot pan to the till, takes money with greasy hands and forgets the soup.

## The problem: everything in one method
A program tells you in the morning whether you should take the bicycle. It asks a weather service, decides, and prints a text.

```java
class BikeAdvice {
    void run() {
        String answer = "temp=14;rain=70";                         // from the network
        int temp = Integer.parseInt(answer.split(";")[0].split("=")[1]);
        int rain = Integer.parseInt(answer.split(";")[1].split("=")[1]);
        String html = "<h1>Today</h1>";
        if (rain > 60) html += "<b>Take the bus</b>";
        else if (temp < 3) html += "<b>Take the bus, it is icy</b>";
        else html += "<b>Take the bicycle</b>";
        System.out.println(html);
    }
}

new BikeAdvice().run();
```
```python
class BikeAdvice:
    def run(self) -> None:
        answer = "temp=14;rain=70"                                 # from the network
        temp = int(answer.split(";")[0].split("=")[1])
        rain = int(answer.split(";")[1].split("=")[1])
        html = "<h1>Today</h1>"
        if rain > 60:
            html += "<b>Take the bus</b>"
        elif temp < 3:
            html += "<b>Take the bus, it is icy</b>"
        else:
            html += "<b>Take the bicycle</b>"
        print(html)

BikeAdvice().run()
```
```text
<h1>Today</h1><b>Take the bus</b>
```

Ten lines, and three different worlds are knotted together:

::cells Which line cares about what?
row Lines 1 to 3: network and text format:cool
row Lines 4 to 7: decision:ok, HTML:hot, decision:ok, HTML:hot
row Line 8: output:hot
note: in the middle the decision and the HTML are woven into each other
::

Now try three wishes that will surely come: (1) The weather service sends JSON. (2) A phone app wants the same advice, without HTML. (3) You want to test "rain 60" and "rain 61" without the real weather. For each wish you must open the same method, and each time you can break the other two.

## Cut where the reasons are different
The best question for finding the cuts: **who wants this change, and why?**

::stack Three concerns, three reasons to change
cols: Concern | Changes when | Who asks for it
{tcp} Getting the weather | the service changes its format or its address | the other company
{good} The decision | you find that 50 percent rain is already too much | you, the cyclist
{eth} Showing it | a new design, a phone app, another language | the designer
::

::uml Three parts, and one that connects them
interface WeatherSource:hl@0,0 | + today(): Weather
record Weather@1.3,1 | temp: int | rain: int
BikeRule:ok@1.3,0 | + advice(weather): Advice
interface Screen@2.6,0 | + show(advice)
MorningApp@1.3,-1 | + run()
MorningApp --> WeatherSource: 1. ask
MorningApp --> BikeRule: 2. decide
MorningApp --> Screen: 3. show
WeatherSource ..> Weather
BikeRule ..> Weather
::

```java
record Weather(int temp, int rain) {}
enum Advice { BICYCLE, BUS_RAIN, BUS_ICE }

interface WeatherSource { Weather today(); }
interface Screen { void show(Advice advice); }

class TextWeatherSource implements WeatherSource {
    private final String answer;
    TextWeatherSource(String answer) { this.answer = answer; }

    @Override public Weather today() {
        String[] parts = answer.split(";");
        return new Weather(number(parts[0]), number(parts[1]));
    }
    private int number(String part) { return Integer.parseInt(part.split("=")[1]); }
}

class BikeRule {
    Advice advice(Weather w) {
        if (w.rain() > 60) return Advice.BUS_RAIN;
        if (w.temp() < 3) return Advice.BUS_ICE;
        return Advice.BICYCLE;
    }
}

class HtmlScreen implements Screen {
    @Override public void show(Advice advice) {
        String text = switch (advice) {
            case BICYCLE -> "Take the bicycle";
            case BUS_RAIN -> "Take the bus";
            case BUS_ICE -> "Take the bus, it is icy";
        };
        System.out.println("<h1>Today</h1><b>" + text + "</b>");
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum, auto

@dataclass(frozen=True)
class Weather:
    temp: int
    rain: int

class Advice(Enum):
    BICYCLE = auto()
    BUS_RAIN = auto()
    BUS_ICE = auto()

class WeatherSource(ABC):
    @abstractmethod
    def today(self) -> Weather: ...

class Screen(ABC):
    @abstractmethod
    def show(self, advice: Advice) -> None: ...

class TextWeatherSource(WeatherSource):
    def __init__(self, answer: str) -> None:
        self._answer = answer

    def today(self) -> Weather:
        temp, rain = (int(p.split("=")[1]) for p in self._answer.split(";"))
        return Weather(temp, rain)

class BikeRule:
    def advice(self, w: Weather) -> Advice:
        if w.rain > 60:
            return Advice.BUS_RAIN
        if w.temp < 3:
            return Advice.BUS_ICE
        return Advice.BICYCLE

class HtmlScreen(Screen):
    TEXT = {Advice.BICYCLE: "Take the bicycle", Advice.BUS_RAIN: "Take the bus",
            Advice.BUS_ICE: "Take the bus, it is icy"}

    def show(self, advice: Advice) -> None:
        print(f"<h1>Today</h1><b>{self.TEXT[advice]}</b>")
```

One small class connects the three. It contains no rule and no HTML, only the order of the steps.

```java
class MorningApp {
    private final WeatherSource source;
    private final BikeRule rule = new BikeRule();
    private final Screen screen;
    MorningApp(WeatherSource source, Screen screen) {
        this.source = source;
        this.screen = screen;
    }
    void run() { screen.show(rule.advice(source.today())); }
}

new MorningApp(new TextWeatherSource("temp=14;rain=70"), new HtmlScreen()).run();
BikeRule rule = new BikeRule();
System.out.println("rain 60: " + rule.advice(new Weather(14, 60)));
System.out.println("rain 61: " + rule.advice(new Weather(14, 61)));
```
```python
class MorningApp:
    def __init__(self, source: WeatherSource, screen: Screen) -> None:
        self._source = source
        self._rule = BikeRule()
        self._screen = screen

    def run(self) -> None:
        self._screen.show(self._rule.advice(self._source.today()))

MorningApp(TextWeatherSource("temp=14;rain=70"), HtmlScreen()).run()
rule = BikeRule()
print("rain 60: " + rule.advice(Weather(14, 60)).name)
print("rain 61: " + rule.advice(Weather(14, 61)).name)
```
```text
<h1>Today</h1><b>Take the bus</b>
rain 60: BICYCLE
rain 61: BUS_RAIN
```

The rule can now be tested in two lines, without network and without HTML.

::useq The app only says who is next
app: MorningApp | source: WeatherSource | rule: BikeRule | screen: Screen
0>1: today()
1-->0: Weather(14, 70)
0>2: advice(weather)
2-->0: BUS_RAIN
0>3: show(BUS_RAIN)
3-->0: done
::

## Where the wishes land now
::cells Which class do you open?
row New format from the service: TextWeatherSource:hot, BikeRule:dim, HtmlScreen:dim
row 50 percent is too much: TextWeatherSource:dim, BikeRule:hot, HtmlScreen:dim
row A phone app: TextWeatherSource:dim, BikeRule:dim, PhoneScreen:new
note: red = changed, violet = new, grey = nobody touches it
::

## Layers: the same idea for a whole program
Bigger programs are cut the same way, into layers. You will meet these names in every interview:

::stack The usual layers
cols: Layer | Cares about | Must not know
{eth} Screen or web entrance | Input and output, texts, buttons | How things are stored
{tcp} Service | The order of the steps for one task | HTML, SQL
{good} Core (domain) | The rules and the data they need | Everything above and below
{plain} Storage | Files, databases | The rules
::

The [Repository](repository.html) and [MVC](mvc.html) patterns are nothing but this cut with a name.

## How far should you cut?
- Too little: one method cares about everything.
- Too much: forty tiny classes, and you jump around to understand one sentence.
- Right: you can say for each class in one short sentence what it cares about, and a normal wish touches one or two classes.

Some concerns run through everything: writing a log, checking who the user is, measuring time. They are called **cross-cutting concerns**. Do not write them into every method. Wrap them around it, for example with a [Decorator](decorator.html).

::flow Logging lies around the rule, not inside it
MorningApp:s@0,0 | Logging wrapper:hl@1,0 | BikeRule:ok@2,0
Log file:st@1,1
MorningApp > Logging wrapper: advice(w)
Logging wrapper > BikeRule: advice(w)
Logging wrapper ~> Log file: who asked, what came out
::

> tip: The easiest cut of all|In an interview, never print inside your core classes. Let the parking lot **return** a ticket, and let `main` print it. This one habit already separates two concerns.

## The official words
| They say | It means |
| **SoC** | Short for separation of concerns |
| **Presentation layer** | The part that shows things: web page, phone, printer |
| **Business logic** | The rules of the story, such as "too much rain, take the bus" |
| **Orchestration** | Calling the parts in the right order, like `MorningApp` |
| **Module** | A group of classes with one topic and a clear border |

!! Each part cares about one thing: getting data, deciding, or showing. I cut where the reasons for a change are different.
!! My core classes return results and never print. So I can test the rules without a screen.
!! Things that run through everything, like logging, I wrap around the code instead of mixing them in.

?? What is a concern?
One thing the program must care about, for example getting data, a business rule, or how a result is shown.
?? How do you find a good place for a cut?
Ask who would want this part to change and why. Different reasons belong in different places.
?? Why should the rule not print anything itself?
Then it can be used for a web page, a phone and a test. Printing belongs to the screen.
?? What does the class `MorningApp` do?
It only connects the parts and says in which order they work. It has no rule and no design of its own.
?? What is a cross-cutting concern?
Something needed nearly everywhere, like logging or access checks. It is best wrapped around the code, not mixed into each method.
